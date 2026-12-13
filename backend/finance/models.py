from django.conf import settings
from django.db import models
from django.db.models import Q


def money_field(**kwargs):
    return models.DecimalField(max_digits=19, decimal_places=4, **kwargs)


class Flow(models.TextChoices):
    """Direction of money. Amounts are always positive; this gives the sign."""

    INCOME = "income"
    EXPENSE = "expense"


class Profile(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile"
    )
    auth0_sub = models.CharField(max_length=150, unique=True)
    currency = models.CharField(max_length=3, default="MYR")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.auth0_sub


class Account(models.Model):
    class Type(models.TextChoices):
        CASH = "cash"
        BANK = "bank"
        EWALLET = "ewallet", "E-Wallet"
        CREDIT_CARD = "credit_card"
        SAVINGS = "savings"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="accounts"
    )
    name = models.CharField(max_length=60)
    type = models.CharField(max_length=12, choices=Type.choices)
    opening_balance = money_field(default=0)
    is_archived = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name", "id"]
        constraints = [
            models.UniqueConstraint(fields=["user", "name"], name="account_unique_name"),
            models.CheckConstraint(
                condition=Q(type__in=["cash", "bank", "ewallet", "credit_card", "savings"]),
                name="account_valid_type",
            ),
        ]

    def __str__(self):
        return self.name


class Category(models.Model):
    # user is NULL for the shared default categories.
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="categories",
        null=True,
        blank=True,
    )
    name = models.CharField(max_length=60)
    type = models.CharField(max_length=7, choices=Flow.choices)
    is_archived = models.BooleanField(default=False)
    # Transfers move money between your own accounts, so they are not income or spending.
    excluded_from_reports = models.BooleanField(default=False)

    class Meta:
        ordering = ["type", "name", "id"]
        verbose_name_plural = "categories"
        constraints = [
            models.UniqueConstraint(
                fields=["name", "type"],
                condition=Q(user__isnull=True),
                name="category_unique_default",
            ),
            models.UniqueConstraint(
                fields=["user", "name", "type"],
                condition=Q(user__isnull=False),
                name="category_unique_per_user",
            ),
            models.CheckConstraint(condition=Q(type__in=Flow.values), name="category_valid_type"),
        ]

    def __str__(self):
        return self.name


class Transaction(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="transactions"
    )
    account = models.ForeignKey(Account, on_delete=models.PROTECT, related_name="transactions")
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="transactions")
    type = models.CharField(max_length=7, choices=Flow.choices)
    amount = money_field()
    date = models.DateField()
    note = models.CharField(max_length=255, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-date", "-id"]
        indexes = [
            models.Index(fields=["user", "-date"], name="tx_user_date"),
            models.Index(fields=["user", "category", "date"], name="tx_user_category_date"),
        ]
        constraints = [
            models.CheckConstraint(condition=Q(amount__gt=0), name="tx_amount_positive"),
            models.CheckConstraint(condition=Q(type__in=Flow.values), name="tx_valid_type"),
        ]

    def __str__(self):
        return f"{self.date} {self.type} {self.amount}"


class Budget(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="budgets"
    )
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name="budgets")
    month = models.DateField()  # always the first day of the month
    amount = money_field()

    class Meta:
        ordering = ["month", "category__name", "id"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "category", "month"], name="budget_unique_per_month"
            ),
            models.CheckConstraint(condition=Q(amount__gt=0), name="budget_amount_positive"),
            models.CheckConstraint(condition=Q(month__day=1), name="budget_month_first_day"),
        ]

    def __str__(self):
        return f"{self.month:%Y-%m} {self.amount}"
