from functools import lru_cache

import jwt
from django.conf import settings
from django.contrib.auth import get_user_model
from rest_framework.authentication import BaseAuthentication, get_authorization_header
from rest_framework.exceptions import AuthenticationFailed

from .models import Profile


@lru_cache(maxsize=1)
def jwk_client() -> jwt.PyJWKClient:
    return jwt.PyJWKClient(f"https://{settings.AUTH0_DOMAIN}/.well-known/jwks.json")


def decode_access_token(token: str) -> dict:
    key = jwk_client().get_signing_key_from_jwt(token).key
    return jwt.decode(
        token,
        key,
        algorithms=["RS256"],
        audience=settings.AUTH0_AUDIENCE,
        issuer=f"https://{settings.AUTH0_DOMAIN}/",
        options={"require": ["exp", "iss", "aud", "sub"]},
    )


def user_for_sub(sub: str):
    # The first page load fires several requests at once, so both steps must survive a race.
    user, _ = get_user_model().objects.get_or_create(username=sub)
    Profile.objects.get_or_create(user=user, defaults={"auth0_sub": sub})
    return user


class Auth0JWTAuthentication(BaseAuthentication):
    def authenticate(self, request):
        parts = get_authorization_header(request).split()
        if not parts or parts[0].lower() != b"bearer":
            return None
        if len(parts) != 2:
            raise AuthenticationFailed("Malformed Authorization header.")
        if not settings.AUTH0_DOMAIN or not settings.AUTH0_AUDIENCE:
            raise AuthenticationFailed("Auth0 is not configured. Fill in backend/.env.")
        try:
            claims = decode_access_token(parts[1].decode())
        except (jwt.PyJWTError, UnicodeDecodeError) as error:
            raise AuthenticationFailed("Invalid or expired token.") from error
        return user_for_sub(claims["sub"]), claims

    def authenticate_header(self, request):
        return "Bearer"
