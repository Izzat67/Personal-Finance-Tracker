from datetime import date

from .conftest import category


def budgets(person, month="2026-03"):
    return person.client.get(f"/api/budgets/?month={month}").json()


def test_spent_counts_only_this_user_category_month_and_type(alice, bob):
    food = category("Food")
    account = alice.account()
    alice.budget(food, "100")
    alice.tx(account, food, "30", on=date(2026, 3, 1))
    alice.tx(account, food, "15.5", on=date(2026, 3, 31))
    alice.tx(account, food, "500", on=date(2026, 2, 28))
    alice.tx(account, category("Health"), "70")
    alice.tx(account, category("Gift", "income"), "70")
    bob.tx(bob.account(), food, "1000")

    [row] = budgets(alice)
    assert (row["spent"], row["remaining"], row["percent"]) == ("45.5000", "54.5000", 45.5)


def test_over_budget_and_untouched_budgets(alice):
    food = category("Food")
    alice.budget(food, "10")
    alice.budget(category("Health"), "10")
    alice.tx(alice.account(), food, "25")

    rows = {row["category_name"]: row for row in budgets(alice)}
    assert (rows["Food"]["remaining"], rows["Food"]["percent"]) == ("-15.0000", 250.0)
    assert (rows["Health"]["spent"], rows["Health"]["percent"]) == ("0.0000", 0.0)


def test_listing_budgets_does_not_query_per_row(alice, django_assert_num_queries):
    for name in ("Food", "Health", "Shopping"):
        alice.budget(category(name), "10")
    # user lookup, profile lookup, one list query
    with django_assert_num_queries(3):
        assert len(budgets(alice)) == 3


def test_create_update_and_duplicate(alice):
    body = {"category": category("Food").pk, "month": "2026-03", "amount": "200"}
    created = alice.client.post("/api/budgets/", body, format="json")
    assert created.status_code == 201
    assert created.json()["month"] == "2026-03"
    assert created.json()["spent"] == "0.0000"
    assert alice.client.post("/api/budgets/", body, format="json").status_code == 400
    url = f"/api/budgets/{created.json()['id']}/"
    assert alice.client.patch(url, {"amount": "300"}, format="json").status_code == 200


def test_income_and_transfer_categories_cannot_be_budgeted(alice):
    for cat in (category("Salary", "income"), category("Transfer")):
        body = {"category": cat.pk, "month": "2026-03", "amount": "1"}
        assert alice.client.post("/api/budgets/", body, format="json").status_code == 400
