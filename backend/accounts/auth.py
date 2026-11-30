"""Stateless login tokens, built on Django's signing module (no extra packages)."""
from django.core import signing
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed

from .models import Account

TOKEN_SALT = "splitflow.auth.v1"
TOKEN_MAX_AGE = 60 * 60 * 24 * 30  # 30 days


def make_token(account):
    return signing.dumps({"uid": account.id}, salt=TOKEN_SALT)


class BearerTokenAuthentication(BaseAuthentication):
    """Reads `Authorization: Bearer <token>` and sets request.user to the Account."""

    keyword = "Bearer"

    def authenticate(self, request):
        header = request.headers.get("Authorization", "")
        if not header:
            return None  # not logged in; permission classes decide if that is allowed

        parts = header.split()
        if len(parts) != 2 or parts[0] != self.keyword:
            raise AuthenticationFailed("Invalid Authorization header.")

        try:
            data = signing.loads(parts[1], salt=TOKEN_SALT, max_age=TOKEN_MAX_AGE)
        except signing.SignatureExpired:
            raise AuthenticationFailed("Your session has expired. Please log in again.")
        except signing.BadSignature:
            raise AuthenticationFailed("Invalid login token.")

        account = Account.objects.filter(pk=data.get("uid")).first()
        if account is None:
            raise AuthenticationFailed("This account no longer exists.")
        return (account, parts[1])

    def authenticate_header(self, request):
        # Makes DRF answer 401 (not 403) when the token is missing or bad.
        return self.keyword
