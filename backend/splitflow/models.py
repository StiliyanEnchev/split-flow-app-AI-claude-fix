from django.db import models
from django.db.models import Sum
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from accounts.models import Account

CURRENCIES = [
    ("EUR", "Euro (€)"),
    ("USD", "US dollar ($)"),
    ("GBP", "British pound (£)"),
    ("BGN", "Bulgarian lev (лв)"),
]


class Bill(models.Model):
    """A shared 'pot' for a trip or event. Everyone in it splits every expense equally."""

    title = models.CharField(max_length=100)
    location = models.CharField(max_length=50)
    currency = models.CharField(max_length=3, choices=CURRENCIES, default="EUR")
    created_by = models.ForeignKey(Account, on_delete=models.CASCADE, related_name="bills")
    created_on = models.DateTimeField(auto_now_add=True)
    is_closed = models.BooleanField(default=False)
    spend = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    def __str__(self):
        return self.title


class BillEntry(models.Model):
    """One expense: `user` paid `amount` for the whole group."""

    bill = models.ForeignKey(Bill, on_delete=models.CASCADE, related_name="entries")
    user = models.ForeignKey(Account, on_delete=models.CASCADE, related_name="contributions")
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    added_on = models.DateTimeField(auto_now_add=True)
    notes = models.TextField(blank=True, null=True)

    def __str__(self):
        return f"{self.user.username} - {self.amount}"


class BillUser(models.Model):
    """Membership: who takes part in (and shares the cost of) a bill."""

    bill = models.ForeignKey(Bill, on_delete=models.CASCADE)
    user = models.ForeignKey(Account, on_delete=models.CASCADE)
    joined_on = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["bill", "user"], name="unique_member_per_bill"),
        ]


class Transfer(models.Model):
    """
    A payment `from_user` should make to `to_user` to settle the bill.
    Created when the bill is closed, so the plan stays fixed while people pay.
    """

    bill = models.ForeignKey(Bill, on_delete=models.CASCADE, related_name="transfers")
    from_user = models.ForeignKey(Account, on_delete=models.CASCADE, related_name="transfers_out")
    to_user = models.ForeignKey(Account, on_delete=models.CASCADE, related_name="transfers_in")
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    is_paid = models.BooleanField(default=False)
    paid_on = models.DateTimeField(null=True, blank=True)


@receiver([post_save, post_delete], sender=BillEntry)
def update_bill_spend(sender, instance, **kwargs):
    """Keep Bill.spend equal to the sum of its entries."""
    total = BillEntry.objects.filter(bill_id=instance.bill_id).aggregate(total=Sum("amount"))["total"] or 0
    Bill.objects.filter(pk=instance.bill_id).update(spend=total)
