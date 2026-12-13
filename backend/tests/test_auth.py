import time

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from rest_framework.test import APIClient

from finance.models import Profile

pytestmark = pytest.mark.django_db


def get_me(token=None):
    client = APIClient()
    if token:
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return client.get("/api/me/")


def test_health_needs_no_token():
    assert APIClient().get("/api/health/").status_code == 200


def test_valid_token_creates_exactly_one_profile(make_token):
    assert get_me(make_token()).json() == {"currency": "MYR"}
    assert get_me(make_token()).status_code == 200
    assert Profile.objects.filter(auth0_sub="auth0|alice").count() == 1


@pytest.mark.parametrize(
    "claims",
    [
        {"exp": int(time.time()) - 60},
        {"aud": "https://someone-elses.api"},
        {"iss": "https://evil.test/"},
    ],
    ids=["expired", "wrong-audience", "wrong-issuer"],
)
def test_bad_claims_are_rejected(make_token, claims):
    assert get_me(make_token(**claims)).status_code == 401
    assert not Profile.objects.exists()


def test_token_signed_by_another_key_is_rejected(make_token):
    stranger = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    assert get_me(make_token(key=stranger)).status_code == 401


def test_symmetric_algorithm_is_rejected(make_token):
    assert get_me(make_token(algorithm="HS256", key="x" * 32)).status_code == 401


def test_unsigned_token_is_rejected():
    token = jwt.encode({"sub": "auth0|alice"}, None, algorithm="none")
    assert get_me(token).status_code == 401


@pytest.mark.parametrize("token", [None, "not-a-jwt"])
def test_missing_or_garbage_token_is_rejected(token):
    assert get_me(token).status_code == 401
