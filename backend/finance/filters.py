import django_filters
from django.db.models import Q

from .models import Flow, Transaction


class TransactionFilter(django_filters.FilterSet):
    """Shared by the list and the CSV export so both always return the same rows."""

    date_from = django_filters.DateFilter(field_name="date", lookup_expr="gte")
    date_to = django_filters.DateFilter(field_name="date", lookup_expr="lte")
    account = django_filters.NumberFilter(field_name="account_id")
    category = django_filters.NumberFilter(field_name="category_id")
    type = django_filters.ChoiceFilter(choices=Flow.choices)
    search = django_filters.CharFilter(method="filter_search")

    class Meta:
        model = Transaction
        fields = []

    def filter_search(self, queryset, name, value):
        return queryset.filter(Q(note__icontains=value) | Q(category__name__icontains=value))
