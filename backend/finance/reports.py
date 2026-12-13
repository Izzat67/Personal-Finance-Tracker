"""Money math. Every total here is computed by the database."""

from datetime import date
from decimal import Decimal

from django.db.models import DecimalField, F, OuterRef, Q, Subquery, Sum, Value
from django.db.models.functions import Coalesce, TruncMonth

from .models import Flow, Transaction

MONEY = DecimalField(max_digits=19, decimal_places=4)
ZERO = Value(Decimal("0"), output_field=MONEY)


def money(value) -> str:
    # SQLite sums decimals as floating point, so round back to 4 places on the way out.
    return f"{Decimal(value or 0).quantize(Decimal('0.0001'))}"


def add_months(month: date, count: int) -> date:
    index = month.year * 12 + month.month - 1 + count
    return date(index // 12, index % 12 + 1, 1)


def total(path: str = "amount", **conditions):
    condition = Q(**conditions) if conditions else None
    return Coalesce(Sum(path, filter=condition), ZERO, output_field=MONEY)


def with_balance(accounts):
    return accounts.annotate(
        current_balance=F("opening_balance")
        + total("transactions__amount", transactions__type=Flow.INCOME)
        - total("transactions__amount", transactions__type=Flow.EXPENSE)
    )


def with_spent(budgets):
    spent = (
        Transaction.objects.annotate(month=TruncMonth("date"))
        .filter(
            user=OuterRef("user"),
            category=OuterRef("category"),
            month=OuterRef("month"),
            type=Flow.EXPENSE,
        )
        .order_by()
        .values("category")
        .annotate(sum=Sum("amount"))
        .values("sum")
    )
    return budgets.annotate(spent=Coalesce(Subquery(spent), ZERO, output_field=MONEY))


def reportable(user, start: date, end: date):
    """Transactions in [start, end) that count as real income or spending."""
    return Transaction.objects.filter(
        user=user, date__gte=start, date__lt=end, category__excluded_from_reports=False
    )


def month_summary(user, month: date) -> dict:
    totals = reportable(user, month, add_months(month, 1)).aggregate(
        income=total(type=Flow.INCOME), expense=total(type=Flow.EXPENSE)
    )
    return {
        "income": money(totals["income"]),
        "expense": money(totals["expense"]),
        "net": money(totals["income"] - totals["expense"]),
    }


def spending_by_category(user, month: date) -> list[dict]:
    rows = (
        reportable(user, month, add_months(month, 1))
        .filter(type=Flow.EXPENSE)
        .values("category_id", "category__name")
        .annotate(sum=total())
        .order_by("-sum", "category__name")
    )
    return [
        {"category": r["category_id"], "name": r["category__name"], "total": money(r["sum"])}
        for r in rows
    ]


def trend(user, end: date, months: int) -> list[dict]:
    start = add_months(end, 1 - months)
    rows = (
        reportable(user, start, add_months(end, 1))
        .annotate(month=TruncMonth("date"))
        .values("month")
        .annotate(income=total(type=Flow.INCOME), expense=total(type=Flow.EXPENSE))
        .order_by("month")
    )
    found = {r["month"]: r for r in rows}
    result = []
    for offset in range(months):
        month = add_months(start, offset)
        row = found.get(month, {})
        result.append(
            {
                "month": f"{month:%Y-%m}",
                "income": money(row.get("income")),
                "expense": money(row.get("expense")),
            }
        )
    return result
