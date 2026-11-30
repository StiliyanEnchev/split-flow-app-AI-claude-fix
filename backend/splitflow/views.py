from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from accounts.models import Account

from .models import Bill, BillEntry, BillUser, Transfer
from .serializers import BillEntrySerializer, BillListSerializer, BillWriteSerializer
from .services import bill_payload, compute_summary, money, to_cents


# ---------------------------------------------------------------- helpers

def _member_bill(request, bill_id):
    """The bill, but only if the logged-in person is in it (otherwise None -> 404)."""
    return Bill.objects.filter(pk=bill_id, billuser__user=request.user).select_related("created_by").first()


def _not_found(message="Bill not found."):
    return Response({"detail": message}, status=status.HTTP_404_NOT_FOUND)


def _closed():
    return Response(
        {"detail": "This bill is closed. Ask the creator to reopen it to make changes."},
        status=status.HTTP_400_BAD_REQUEST,
    )


def _creator_only(request, bill, action):
    if bill.created_by_id != request.user.id:
        return Response(
            {"detail": f"Only {bill.created_by.username}, who created this bill, can {action}."},
            status=status.HTTP_403_FORBIDDEN,
        )
    return None


# ---------------------------------------------------------------- bills

@api_view(["GET", "POST"])
def bills(request):
    """GET: my bills. POST: create a bill (I become its first member)."""
    if request.method == "GET":
        mine = Bill.objects.filter(billuser__user=request.user).select_related("created_by").order_by("-created_on")
        return Response(BillListSerializer(mine, many=True).data)

    serializer = BillWriteSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    with transaction.atomic():
        bill = serializer.save(created_by=request.user)
        BillUser.objects.create(bill=bill, user=request.user)
    return Response(BillListSerializer(bill).data, status=status.HTTP_201_CREATED)


@api_view(["GET", "PATCH"])
def bill_detail(request, bill_id):
    bill = _member_bill(request, bill_id)
    if bill is None:
        return _not_found()

    if request.method == "PATCH":
        if bill.is_closed:
            return _closed()
        serializer = BillWriteSerializer(bill, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()

    return Response(bill_payload(bill))


@api_view(["POST"])
def bills_leave(request):
    """
    Remove me from the selected bills (the dashboard's Delete button).
    A bill disappears once its last member leaves.
    I can't leave while the maths still depends on me:
      - an open bill where I added expenses
      - a closed bill with payments not marked as paid yet
    """
    raw_ids = request.data.get("bill_ids")
    if not isinstance(raw_ids, list) or not raw_ids:
        return Response({"detail": "No bills selected."}, status=status.HTTP_400_BAD_REQUEST)
    try:
        bill_ids = [int(i) for i in raw_ids]
    except (TypeError, ValueError):
        return Response({"detail": "Invalid bill ids."}, status=status.HTTP_400_BAD_REQUEST)

    left, blocked = [], []
    for bill in Bill.objects.filter(id__in=bill_ids, billuser__user=request.user).distinct():
        if bill.is_closed:
            reason = "Some payments in this bill are not marked as paid yet." if bill.transfers.filter(is_paid=False).exists() else None
        else:
            reason = (
                "You added expenses to this bill. Close it, or delete your expenses, first."
                if bill.entries.filter(user=request.user).exists()
                else None
            )

        if reason:
            blocked.append({"id": bill.id, "title": bill.title, "reason": reason})
            continue

        bill_pk = bill.id  # bill.delete() clears bill.id, so remember it first
        BillUser.objects.filter(bill=bill, user=request.user).delete()
        if not BillUser.objects.filter(bill=bill).exists():
            bill.delete()
        left.append(bill_pk)

    return Response({"left": left, "blocked": blocked})


# ---------------------------------------------------------------- members

@api_view(["POST"])
def member_add(request, bill_id):
    """Add a registered person to the bill by username or email."""
    bill = _member_bill(request, bill_id)
    if bill is None:
        return _not_found()
    if bill.is_closed:
        return _closed()

    identifier = str(request.data.get("identifier") or "").strip()
    if not identifier:
        return Response({"detail": "Enter a username or email."}, status=status.HTTP_400_BAD_REQUEST)

    account = Account.objects.filter(Q(username__iexact=identifier) | Q(email__iexact=identifier)).first()
    if account is None:
        return Response(
            {"detail": "No one with that username or email has signed up yet."},
            status=status.HTTP_404_NOT_FOUND,
        )

    _, created = BillUser.objects.get_or_create(bill=bill, user=account)
    if not created:
        return Response({"detail": f"{account.username} is already in this bill."}, status=status.HTTP_400_BAD_REQUEST)
    return Response(bill_payload(bill), status=status.HTTP_201_CREATED)


# ---------------------------------------------------------------- expenses

@api_view(["POST"])
def entry_create(request, bill_id):
    """I paid for something for the group."""
    bill = _member_bill(request, bill_id)
    if bill is None:
        return _not_found()
    if bill.is_closed:
        return _closed()

    serializer = BillEntrySerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save(bill=bill, user=request.user)
    return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(["PATCH", "PUT", "DELETE"])
def entry_detail(request, entry_id):
    """Edit or delete an expense. Only the person who paid can."""
    entry = (
        BillEntry.objects.select_related("bill", "user")
        .filter(pk=entry_id, bill__billuser__user=request.user)
        .first()
    )
    if entry is None:
        return Response({"detail": "Expense not found."}, status=status.HTTP_404_NOT_FOUND)
    if entry.user_id != request.user.id:
        return Response(
            {"detail": f"Only {entry.user.username}, who paid, can change this expense."},
            status=status.HTTP_403_FORBIDDEN,
        )
    if entry.bill.is_closed:
        return _closed()

    if request.method == "DELETE":
        entry.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    serializer = BillEntrySerializer(entry, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)


# ---------------------------------------------------------------- settling up

@api_view(["POST"])
def bill_close(request, bill_id):
    """Lock the bill and save the payments that settle it."""
    bill = _member_bill(request, bill_id)
    if bill is None:
        return _not_found()
    denied = _creator_only(request, bill, "close it")
    if denied:
        return denied
    if bill.is_closed:
        return _closed()

    with transaction.atomic():
        summary = compute_summary(bill)
        Transfer.objects.filter(bill=bill).delete()
        Transfer.objects.bulk_create(
            [
                Transfer(bill=bill, from_user_id=src, to_user_id=dst, amount=money(cents))
                for src, dst, cents in summary["transfers"]
            ]
        )
        bill.is_closed = True
        bill.save(update_fields=["is_closed"])
    return Response(bill_payload(bill))


@api_view(["POST"])
def bill_reopen(request, bill_id):
    """Unlock a closed bill (only while no payment has been marked as paid)."""
    bill = _member_bill(request, bill_id)
    if bill is None:
        return _not_found()
    denied = _creator_only(request, bill, "reopen it")
    if denied:
        return denied
    if not bill.is_closed:
        return Response({"detail": "This bill is already open."}, status=status.HTTP_400_BAD_REQUEST)
    if bill.transfers.filter(is_paid=True).exists():
        return Response(
            {"detail": "Some payments are already marked as paid, so this bill can't be reopened."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    with transaction.atomic():
        bill.transfers.all().delete()
        bill.is_closed = False
        bill.save(update_fields=["is_closed"])
    return Response(bill_payload(bill))


@api_view(["POST"])
def transfer_paid(request, transfer_id):
    """Mark a payment as paid / not paid. Either person in the payment can do it."""
    transfer = (
        Transfer.objects.select_related("bill")
        .filter(pk=transfer_id, bill__billuser__user=request.user)
        .first()
    )
    if transfer is None:
        return Response({"detail": "Payment not found."}, status=status.HTTP_404_NOT_FOUND)
    if request.user.id not in (transfer.from_user_id, transfer.to_user_id):
        return Response(
            {"detail": "Only the two people in this payment can mark it as paid."},
            status=status.HTTP_403_FORBIDDEN,
        )

    is_paid = request.data.get("is_paid", True)
    if not isinstance(is_paid, bool):
        return Response({"detail": "is_paid must be true or false."}, status=status.HTTP_400_BAD_REQUEST)

    transfer.is_paid = is_paid
    transfer.paid_on = timezone.now() if is_paid else None
    transfer.save(update_fields=["is_paid", "paid_on"])
    return Response(bill_payload(transfer.bill))
