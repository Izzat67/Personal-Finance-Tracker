from datetime import date
from decimal import Decimal

import pytest
from django.db import IntegrityError, transaction

from finance.models import Category

from .conftest import category


def rejected(create):
    with pytest.raises(IntegrityError), transaction.atomic():
        create()


def test_database_constraints(alice):
    account, food = alice.account(), category("Food")
    rejected(lambda: alice.tx(account, food, "-1"))
    rejected(lambda: alice.tx(account, food, "0"))
    alice.budget(food, "10")
    rejected(lambda: alice.budget(food, "20"))
    rejected(lambda: alice.budget(category("Health"), "10", month=date(2026, 3, 2)))
    rejected(lambda: alice.budget(category("Health"), "0"))
    rejected(lambda: Category.objects.create(user=None, name="Food", type="expense"))


def test_amounts_round_trip_exactly(alice):
    row = alice.tx(alice.account(), category("Food"), "10.1")
    row.refresh_from_db()
    assert row.amount == Decimal("10.1000")
    assert alice.client.get(f"/api/transactions/{row.pk}/").json()["amount"] == "10.1000"
