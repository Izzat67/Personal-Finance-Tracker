from decimal import Decimal

from django.db.models import Q
from rest_framework import serializers

from .models import Account, Budget, Category, Flow, Profile, Transaction

SMALLEST_AMOUNT = Decimal("0.0001")


class MonthField(serializers.DateField):
    """A calendar month, written as YYYY-MM and stored as its first day."""

    def __init__(self, **kwargs):
        super().__init__(format="%Y-%m", input_formats=["%Y-%m"], **kwargs)


def money_field(**kwargs):
    return serializers.DecimalField(max_digits=19, decimal_places=4, **kwargs)


class OwnAccountField(serializers.PrimaryKeyRelatedField):
    def get_queryset(self):
        return Account.objects.filter(user=self.context["request"].user)


class VisibleCategoryField(serializers.PrimaryKeyRelatedField):
    def get_queryset(self):
        user = self.context["request"].user
        return Category.objects.filter(Q(user=user) | Q(user__isnull=True))


class ProfileSerializer(serializers.ModelSerializer):
    currency = serializers.RegexField(r"^[A-Z]{3}$")

    class Meta:
        model = Profile
        fields = ["currency"]


class AccountSerializer(serializers.ModelSerializer):
    current_balance = money_field(read_only=True)

    class Meta:
        model = Account
        fields = ["id", "name", "type", "opening_balance", "current_balance", "is_archived"]

    def validate_name(self, name):
        others = Account.objects.filter(user=self.context["request"].user, name__iexact=name)
        if self.instance:
            others = others.exclude(pk=self.instance.pk)
        if others.exists():
            raise serializers.ValidationError("You already have an account with this name.")
        return name


class CategorySerializer(serializers.ModelSerializer):
    is_default = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ["id", "name", "type", "is_archived", "is_default", "excluded_from_reports"]
        read_only_fields = ["excluded_from_reports"]

    def get_is_default(self, category) -> bool:
        return category.user_id is None

    def validate(self, attrs):
        user = self.context["request"].user
        name = attrs.get("name", getattr(self.instance, "name", None))
        kind = attrs.get("type", getattr(self.instance, "type", None))
        if self.instance and kind != self.instance.type:
            raise serializers.ValidationError({"type": "A category's type cannot change."})
        others = Category.objects.filter(
            Q(user=user) | Q(user__isnull=True), name__iexact=name, type=kind
        )
        if self.instance:
            others = others.exclude(pk=self.instance.pk)
        if others.exists():
            raise serializers.ValidationError({"name": "This category already exists."})
        return attrs


class TransactionSerializer(serializers.ModelSerializer):
    account = OwnAccountField()
    category = VisibleCategoryField()
    amount = money_field(min_value=SMALLEST_AMOUNT)
    account_name = serializers.CharField(source="account.name", read_only=True)
    category_name = serializers.CharField(source="category.name", read_only=True)

    class Meta:
        model = Transaction
        fields = [
            "id",
            "type",
            "amount",
            "date",
            "account",
            "account_name",
            "category",
            "category_name",
            "note",
        ]

    def validate(self, attrs):
        def current(field):
            return attrs.get(field, getattr(self.instance, field, None))

        if current("category").type != current("type"):
            raise serializers.ValidationError(
                {"category": "Choose a category that matches the transaction type."}
            )
        # Existing rows may keep an archived account or category; new choices may not.
        for field in ("account", "category"):
            chosen = current(field)
            unchanged = self.instance and getattr(self.instance, f"{field}_id") == chosen.pk
            if chosen.is_archived and not unchanged:
                raise serializers.ValidationError({field: f"This {field} is archived."})
        return attrs


class BudgetSerializer(serializers.ModelSerializer):
    category = VisibleCategoryField()
    category_name = serializers.CharField(source="category.name", read_only=True)
    month = MonthField()
    amount = money_field(min_value=SMALLEST_AMOUNT)
    spent = money_field(read_only=True)
    remaining = serializers.SerializerMethodField()
    percent = serializers.SerializerMethodField()

    class Meta:
        model = Budget
        fields = [
            "id",
            "category",
            "category_name",
            "month",
            "amount",
            "spent",
            "remaining",
            "percent",
        ]
        validators = []  # uniqueness is checked below, against the signed-in user

    def get_remaining(self, budget) -> str:
        return money_field().to_representation(budget.amount - budget.spent)

    def get_percent(self, budget) -> float:
        return round(float(budget.spent / budget.amount * 100), 1)

    def validate(self, attrs):
        category = attrs.get("category", getattr(self.instance, "category", None))
        month = attrs.get("month", getattr(self.instance, "month", None))
        if category.type != Flow.EXPENSE or category.excluded_from_reports:
            raise serializers.ValidationError(
                {"category": "Budgets apply to spending categories only."}
            )
        others = Budget.objects.filter(
            user=self.context["request"].user, category=category, month=month
        )
        if self.instance:
            others = others.exclude(pk=self.instance.pk)
        if others.exists():
            raise serializers.ValidationError(
                {"category": "This category already has a budget for that month."}
            )
        return attrs
