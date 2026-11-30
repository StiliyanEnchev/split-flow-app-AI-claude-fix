from django.contrib.auth.hashers import make_password
from rest_framework import serializers

from .models import Account


class AccountSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8, max_length=128)
    email = serializers.EmailField(max_length=50)

    class Meta:
        model = Account
        fields = ["id", "username", "email", "password"]

    def validate_email(self, value):
        value = value.strip().lower()
        if Account.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate_username(self, value):
        value = value.strip()
        if Account.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError("This username is taken.")
        return value

    def create(self, validated_data):
        validated_data["password"] = make_password(validated_data["password"])
        return super().create(validated_data)


class PublicAccountSerializer(serializers.ModelSerializer):
    """What other people may see about an account."""

    class Meta:
        model = Account
        fields = ["id", "username"]
