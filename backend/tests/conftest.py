import time
from datetime import date
from decimal import Decimal
from types import SimpleNamespace

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from rest_framework.test import APIClient

from finance import auth
from finance.models import Account, Budget, Category, Transaction

DOMAIN = "tenant.test"
AUDIENCE = "https://api.test"


@pytest.fixture(scope="session")
def rsa_key():
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture(autouse=True)
def fake_auth0(settings, monkeypatch, rsa_key):
    """Stand in for Auth0's key endpoint. Token verification itself runs for real."""
    settings.AUTH0_DOMAIN = DOMAIN
    settings.AUTH0_AUDIENCE = AUDIENCE
    signing_key = SimpleNamespace(key=rsa_key.public_key())
    client = SimpleNamespace(get_signing_key_from_jwt=lambda token: signing_key)
    monkeypatch.setattr(auth, "jwk_client", lambda: client)


@pytest.fixture
def make_token(rsa_key):
    def make(sub="auth0|alice", key=None, algorithm="RS256", **overrides):
        claims = {
            "sub": sub,
            "aud": AUDIENCE,
            "iss": f"https://{DOMAIN}/",
            "exp": int(time.time()) + 300,
            **overrides,
        }
        return jwt.encode(claims, key or rsa_key, algorithm=algorithm)

    return make


@pytest.fixture
def client_for(make_token):
    def make(sub):
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {make_token(sub)}")
        return client

    return make


def category(name, kind="expense"):
    return Category.objects.get(user=None, name=name, type=kind)


class Person:
    def __init__(self, client):
        self.client = client
        assert client.get("/api/me/").status_code == 200
        self.user = auth.get_user_model().objects.order_by("-id").first()

    def account(self, name="Bank", opening="0"):
        return Account.objects.create(
            user=self.user, name=name, type="bank", opening_balance=Decimal(opening)
        )

    def tx(self, account, cat, amount, on=date(2026, 3, 10), note=""):
        return Transaction.objects.create(
            user=self.user,
            account=account,
            category=cat,
            type=cat.type,
            amount=Decimal(amount),
            date=on,
            note=note,
        )

    def budget(self, cat, amount, month=date(2026, 3, 1)):
        return Budget.objects.create(
            user=self.user, category=cat, amount=Decimal(amount), month=month
        )


@pytest.fixture
def alice(db, client_for):
    return Person(client_for("auth0|alice"))


@pytest.fixture
def bob(db, client_for):
    return Person(client_for("auth0|bob"))
