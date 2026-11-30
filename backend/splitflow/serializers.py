from decimal import Decimal

from rest_framework import serializers

from .models import CURRENCIES, Bill, BillEntry


class BillEntrySerializer(serializers.ModelSerializer):
    user = serializers.StringRelatedField(read_only=True)
    user_id = serializers.IntegerField(read_only=True)
    amount = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal("0.01"))
    notes = serializers.CharField(max_length=200, required=False, allow_blank=True, allow_null=True)

    class Meta:
        model = BillEntry
        fields = ["id", "user", "user_id", "amount", "notes", "added_on"]


class BillWriteSerializer(serializers.ModelSerializer):
    """Used to create a bill and to edit its title / location / currency."""

    location = serializers.CharField(max_length=50, required=False, allow_blank=True, default="Unknown")
    currency = serializers.ChoiceField(choices=CURRENCIES, required=False, default="EUR")

    class Meta:
        model = Bill
        fields = ["id", "title", "location", "currency"]


class BillListSerializer(serializers.ModelSerializer):
    """One row of the dashboard table."""

    created_on = serializers.SerializerMethodField()
    created_by = serializers.SerializerMethodField()
    member_count = serializers.SerializerMethodField()

    class Meta:
        model = Bill
        fields = ["id", "title", "created_on", "is_closed", "location", "currency", "spend", "created_by", "member_count"]

    def get_created_on(self, obj):
        return obj.created_on.date()

    def get_created_by(self, obj):
        return obj.created_by.username

    def get_member_count(self, obj):
        return obj.billuser_set.count()
