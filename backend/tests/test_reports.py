from datetime import date

import pytest

from .conftest import category


@pytest.fixture
def march(alice):
    account = alice.account()
    food, transport = category("Food"), category("Transport")
    alice.tx(account, category("Salary", "income"), "1000", on=date(2026, 3, 1))
    alice.tx(account, food, "10.1", on=date(2026, 3, 1))
    alice.tx(account, food, "20.2", on=date(2026, 3, 31))
    alice.tx(account, transport, "5", on=date(2026, 3, 15))
    alice.tx(account, category("Transfer"), "500", on=date(2026, 3, 15))
    alice.tx(account, food, "999", on=date(2026, 2, 28))
    alice.tx(account, food, "888", on=date(2026, 4, 1))
    return alice


def test_summary_covers_the_month_and_skips_transfers(march, django_assert_num_queries):
    # user lookup, profile lookup, one aggregate
    with django_assert_num_queries(3):
        body = march.client.get("/api/reports/summary/?month=2026-03").json()
    assert body == {"income": "1000.0000", "expense": "35.3000", "net": "964.7000"}


def test_spending_by_category_is_sorted(march):
    body = march.client.get("/api/reports/by-category/?month=2026-03").json()
    assert [(row["name"], row["total"]) for row in body] == [
        ("Food", "30.3000"),
        ("Transport", "5.0000"),
    ]


def test_trend_fills_empty_months(march):
    body = march.client.get("/api/reports/trend/?months=6&end=2026-04").json()
    assert [row["month"] for row in body] == [
        "2025-11",
        "2025-12",
        "2026-01",
        "2026-02",
        "2026-03",
        "2026-04",
    ]
    assert body[0] == {"month": "2025-11", "income": "0.0000", "expense": "0.0000"}
    assert body[3]["expense"] == "999.0000"
    assert body[4] == {"month": "2026-03", "income": "1000.0000", "expense": "35.3000"}


@pytest.mark.parametrize(
    "url",
    [
        "/api/reports/summary/",
        "/api/reports/summary/?month=2026-13",
        "/api/reports/trend/?end=2026-03&months=99",
        "/api/reports/trend/?end=2026-03&months=x",
        "/api/budgets/?month=march",
        "/api/reports/summary/?month=9999-12",
        "/api/reports/trend/?end=0001-01",
    ],
)
def test_bad_parameters_are_400(alice, url):
    assert alice.client.get(url).status_code == 400
