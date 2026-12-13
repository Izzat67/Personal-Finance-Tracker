import csv
from datetime import datetime

from django.db.models import ProtectedError, Q
from django.http import StreamingHttpResponse
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view, authentication_classes, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from . import reports
from .filters import TransactionFilter
from .models import Account, Budget, Category, Profile, Transaction
from .serializers import (
    AccountSerializer,
    BudgetSerializer,
    CategorySerializer,
    ProfileSerializer,
    TransactionSerializer,
)


def parse_month(value: str | None, field: str = "month"):
    try:
        month = datetime.strptime(value or "", "%Y-%m").date()
        if 1900 <= month.year <= 9000:  # keeps month arithmetic inside what dates can hold
            return month
    except ValueError:
        pass
    raise ValidationError({field: "Use the format YYYY-MM."})


@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def health(request):
    return Response({"status": "ok"})


class MeView(APIView):
    def get(self, request):
        return Response(ProfileSerializer(Profile.objects.get(user=request.user)).data)

    def patch(self, request):
        profile = Profile.objects.get(user=request.user)
        serializer = ProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class OwnedViewSet(viewsets.ModelViewSet):
    """The single place where rows are limited to the signed-in user."""

    def get_queryset(self):
        return super().get_queryset().filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response(
                {"detail": "It still has transactions. Archive it instead."},
                status=status.HTTP_409_CONFLICT,
            )


class AccountViewSet(OwnedViewSet):
    queryset = Account.objects.all()
    serializer_class = AccountSerializer

    def get_queryset(self):
        return reports.with_balance(super().get_queryset())

    def perform_create(self, serializer):
        account = serializer.save(user=self.request.user)
        serializer.instance = self.get_queryset().get(pk=account.pk)

    def perform_update(self, serializer):
        account = serializer.save()
        serializer.instance = self.get_queryset().get(pk=account.pk)


class CategoryViewSet(OwnedViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer

    def get_queryset(self):
        # Unlike other resources, the shared defaults are visible to everyone.
        return Category.objects.filter(Q(user=self.request.user) | Q(user__isnull=True))

    def check_object_permissions(self, request, obj):
        super().check_object_permissions(request, obj)
        if obj.user_id is None and request.method not in ("GET", "HEAD", "OPTIONS"):
            raise PermissionDenied("Default categories cannot be changed.")


class TransactionPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100


class Echo:
    def write(self, value):
        return value


def csv_safe(text: str) -> str:
    # Spreadsheets run cells that start with these characters as formulas.
    return f"'{text}" if text.startswith(("=", "+", "-", "@", "\t", "\r")) else text


class TransactionViewSet(OwnedViewSet):
    queryset = Transaction.objects.select_related("account", "category")
    serializer_class = TransactionSerializer
    pagination_class = TransactionPagination
    filter_backends = [DjangoFilterBackend]
    filterset_class = TransactionFilter

    @action(detail=False)
    def export(self, request):
        rows = self.filter_queryset(self.get_queryset())
        writer = csv.writer(Echo())

        def lines():
            yield "﻿"  # lets Excel read the file as UTF-8
            yield writer.writerow(["date", "type", "amount", "account", "category", "note"])
            for row in rows.iterator():
                yield writer.writerow(
                    [
                        row.date.isoformat(),
                        row.type,
                        reports.money(row.amount),
                        csv_safe(row.account.name),
                        csv_safe(row.category.name),
                        csv_safe(row.note),
                    ]
                )

        response = StreamingHttpResponse(lines(), content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = 'attachment; filename="transactions.csv"'
        return response


class BudgetViewSet(OwnedViewSet):
    queryset = Budget.objects.select_related("category")
    serializer_class = BudgetSerializer

    def get_queryset(self):
        queryset = reports.with_spent(super().get_queryset())
        month = self.request.query_params.get("month")
        if self.action == "list" and month:
            queryset = queryset.filter(month=parse_month(month))
        return queryset

    def perform_create(self, serializer):
        budget = serializer.save(user=self.request.user)
        serializer.instance = self.get_queryset().get(pk=budget.pk)

    def perform_update(self, serializer):
        budget = serializer.save()
        serializer.instance = self.get_queryset().get(pk=budget.pk)


@api_view(["GET"])
def summary(request):
    month = parse_month(request.query_params.get("month"))
    return Response(reports.month_summary(request.user, month))


@api_view(["GET"])
def by_category(request):
    month = parse_month(request.query_params.get("month"))
    return Response(reports.spending_by_category(request.user, month))


@api_view(["GET"])
def trend(request):
    end = parse_month(request.query_params.get("end"), "end")
    try:
        months = int(request.query_params.get("months", 6))
    except ValueError:
        months = 0
    if not 1 <= months <= 24:
        raise ValidationError({"months": "Choose between 1 and 24."})
    return Response(reports.trend(request.user, end, months))
