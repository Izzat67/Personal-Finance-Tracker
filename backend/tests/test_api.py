import csv
import io
from datetime import date

from .conftest import category


def payload(account, cat, **overrides):
    return {
        "type": cat.type,
        "amount": "12.50",
        "date": "2026-03-05",
        "account": account.pk,
        "category": cat.pk,
        **overrides,
    }


def test_balance_follows_transactions(alice):
    created = alice.client.post(
        "/api/accounts/",
        {"name": "Wallet", "type": "cash", "opening_balance": "100"},
        format="json",
    )
    assert created.status_code == 201
    assert created.json()["current_balance"] == "100.0000"
    account_id = created.json()["id"]

    for body in (
        {"type": "income", "amount": "0.1", "category": category("Gift", "income").pk},
        {"type": "income", "amount": "0.2", "category": category("Gift", "income").pk},
        {"type": "expense", "amount": "150", "category": category("Food").pk},
    ):
        body |= {"account": account_id, "date": "2026-03-05"}
        assert alice.client.post("/api/transactions/", body, format="json").status_code == 201

    assert alice.client.get("/api/accounts/").json()[0]["current_balance"] == "-49.7000"


def test_transaction_validation(alice):
    account = alice.account()
    food = category("Food")
    for bad in ({"amount": "0"}, {"amount": "-5"}, {"amount": "1.00001"}, {"type": "income"}):
        response = alice.client.post(
            "/api/transactions/", payload(account, food, **bad), format="json"
        )
        assert response.status_code == 400, bad


def test_archived_rows_stay_editable_but_take_nothing_new(alice):
    account = alice.account()
    existing = alice.tx(account, category("Food"), "1")
    account.is_archived = True
    account.save()

    url = f"/api/transactions/{existing.pk}/"
    assert alice.client.patch(url, {"note": "ok"}, format="json").status_code == 200
    new = alice.client.post("/api/transactions/", payload(account, category("Food")), format="json")
    assert new.status_code == 400


def test_used_account_and_category_cannot_be_deleted(alice):
    account = alice.account()
    created = alice.client.post(
        "/api/categories/", {"name": "Pets", "type": "expense"}, format="json"
    ).json()
    body = payload(account, category("Food"), category=created["id"])
    assert alice.client.post("/api/transactions/", body, format="json").status_code == 201
    assert alice.client.delete(f"/api/accounts/{account.pk}/").status_code == 409
    assert alice.client.delete(f"/api/categories/{created['id']}/").status_code == 409


def test_duplicate_names_are_reported_not_crashed(alice):
    alice.account("Bank")
    for url, body in (
        ("/api/accounts/", {"name": "bank", "type": "bank"}),
        ("/api/categories/", {"name": "food", "type": "expense"}),
    ):
        assert alice.client.post(url, body, format="json").status_code == 400


def test_filters_search_and_pagination(alice):
    cash, bank = alice.account("Cash"), alice.account("Bank")
    food, salary = category("Food"), category("Salary", "income")
    for day in range(1, 26):
        alice.tx(cash, food, "1", on=date(2026, 3, day), note=f"lunch {day}")
    alice.tx(bank, salary, "100", on=date(2026, 4, 1), note="pay")

    def get(query=""):
        return alice.client.get(f"/api/transactions/?{query}").json()

    assert get()["count"] == 26
    assert len(get()["results"]) == 20
    assert len(get("page=2")["results"]) == 6
    assert get()["results"][0]["note"] == "pay"
    assert get(f"account={bank.pk}")["count"] == 1
    assert get(f"category={food.pk}")["count"] == 25
    assert get("type=income")["count"] == 1
    assert get("date_from=2026-03-10&date_to=2026-03-12")["count"] == 3
    assert get("search=lunch 2")["count"] == 7  # 2 and 20 to 25
    assert get("search=salary")["count"] == 1


def test_csv_export_uses_filters_and_defuses_formulas(alice):
    account = alice.account()
    alice.tx(account, category("Food"), "3", note="=HYPERLINK(1)")
    alice.tx(account, category("Salary", "income"), "9")
    response = alice.client.get("/api/transactions/export/?type=expense")
    assert response["Content-Type"].startswith("text/csv")
    text = b"".join(response.streaming_content).decode("utf-8-sig")
    rows = list(csv.reader(io.StringIO(text)))
    assert rows == [
        ["date", "type", "amount", "account", "category", "note"],
        ["2026-03-10", "expense", "3.0000", "Bank", "Food", "'=HYPERLINK(1)"],
    ]


def test_cors_allows_only_the_frontend(client):
    def allowed(origin):
        return client.get("/api/health/", HTTP_ORIGIN=origin).get("Access-Control-Allow-Origin")

    assert allowed("http://localhost:5173") == "http://localhost:5173"
    assert allowed("https://evil.test") is None


def test_currency_must_be_a_code(alice):
    ok = alice.client.patch("/api/me/", {"currency": "USD"}, format="json")
    assert ok.json() == {"currency": "USD"}
    assert alice.client.patch("/api/me/", {"currency": "usd"}, format="json").status_code == 400
