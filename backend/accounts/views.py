from django.contrib.auth.hashers import check_password
from django.http import HttpResponse
from rest_framework import status
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .auth import make_token
from .models import Account
from .serializers import AccountSerializer


def home(request):
    return HttpResponse("Backend running")


def _session(account):
    return {"user_id": account.id, "username": account.username, "email": account.email, "token": make_token(account)}


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def account_create(request):
    """Sign up. Returns a token so the person is logged in straight away."""
    serializer = AccountSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    account = serializer.save()
    return Response(_session(account), status=status.HTTP_201_CREATED)


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def account_login(request):
    email = (request.data.get("email") or "").strip()
    password = request.data.get("password") or ""
    if not email or not password:
        return Response({"error": "Email and password are required."}, status=status.HTTP_400_BAD_REQUEST)

    account = Account.objects.filter(email__iexact=email).first()
    # Same message for "no such account" and "wrong password" so nobody can probe which emails exist.
    if account is None or not check_password(password, account.password):
        return Response({"error": "Invalid email or password."}, status=status.HTTP_401_UNAUTHORIZED)

    return Response({"message": "Login successful", **_session(account)})


@api_view(["GET"])
def account_me(request):
    """The logged-in account (needs a token)."""
    account = request.user
    return Response({"id": account.id, "username": account.username, "email": account.email})
