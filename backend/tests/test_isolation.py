"""Nobody can see or change another user's data."""

import pytest

from finance.models import Account, Budget, Category, Transaction

from .conftest import category


@pytest.fixture
def alices_things(alice):
    account = alice.account("Alice bank", "100")
    own_category = Category.objects.create(user=alice.user, name="Alice hobby", type="expense")
    return {
        "accounts": account,
        "categories": own_category,
        "transactions": alice.tx(account, own_category, "5", note="secret"),
        "budgets": alice.budget(own_category, "50"),
    }


RESOURCES = ["accounts", "categories", "transactions", "budgets"]


@pytest.mark.parametrize("resource", RESOURCES)
def test_list_hides_other_users_rows(alices_things, bob, resource):
    body = bob.client.get(f"/api/{resource}/").json()
    rows = body["results"] if resource == "transactions" else body
    assert alices_things[resource].pk not in [row["id"] for row in rows]


@pytest.mark.parametrize("resource", RESOURCES)
@pytest.mark.parametrize("method", ["get", "patch", "put", "delete"])
def test_detail_routes_404_for_other_users(alices_things, bob, resource, method):
    row = alices_things[resource]
    url = f"/api/{resource}/{row.pk}/"
    response = getattr(bob.client, method)(url, {}, format="json")
    assert response.status_code == 404
    assert type(row).objects.filter(pk=row.pk).exists()


@pytest.mark.parametrize("foreign", ["account", "category"])
def test_cannot_attach_a_transaction_to_another_users_row(alices_things, bob, foreign):
    payload = {
        "type": "expense",
        "amount": "1",
        "date": "2026-03-01",
        "account": bob.account().pk,
        "category": category("Food").pk,
    }
    payload[foreign] = alices_things["accounts" if foreign == "account" else "categories"].pk
    response = bob.client.post("/api/transactions/", payload, format="json")
    assert response.status_code == 400
    assert foreign in response.json()
    assert not Transaction.objects.filter(user=bob.user).exists()


def test_cannot_move_own_transaction_onto_another_users_account(alices_things, bob):
    mine = bob.tx(bob.account(), category("Food"), "1")
    response = bob.client.patch(
        f"/api/transactions/{mine.pk}/",
        {"account": alices_things["accounts"].pk},
        format="json",
    )
    assert response.status_code == 400


def test_cannot_budget_another_users_category(alices_things, bob):
    payload = {"category": alices_things["categories"].pk, "month": "2026-04", "amount": "1"}
    assert bob.client.post("/api/budgets/", payload, format="json").status_code == 400
    assert not Budget.objects.filter(user=bob.user).exists()


def test_reports_and_export_exclude_other_users(alices_things, bob):
    assert bob.client.get("/api/reports/summary/?month=2026-03").json()["expense"] == "0.0000"
    assert bob.client.get("/api/reports/by-category/?month=2026-03").json() == []
    csv = b"".join(bob.client.get("/api/transactions/export/").streaming_content).decode()
    assert "secret" not in csv


def test_filtering_by_another_users_account_returns_nothing(alices_things, bob):
    url = f"/api/transactions/?account={alices_things['accounts'].pk}"
    assert bob.client.get(url).json()["results"] == []


@pytest.mark.parametrize("method", ["patch", "delete"])
def test_default_categories_are_read_only(bob, method):
    food = category("Food")
    response = getattr(bob.client, method)(f"/api/categories/{food.pk}/", {"name": "Mine"})
    assert response.status_code == 403
    assert category("Food").name == "Food"


def test_a_client_cannot_choose_the_owner(alice, bob):
    bob.client.post(
        "/api/accounts/", {"name": "Planted", "type": "cash", "user": alice.user.pk}, format="json"
    )
    assert Account.objects.get(name="Planted").user == bob.user
