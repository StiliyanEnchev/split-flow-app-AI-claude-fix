"""Glue between the database and the pure maths in settlement.py."""
from decimal import Decimal

from .models import BillEntry, BillUser
from .serializers import BillEntrySerializer
from .settlement import minimize_transfers, shares_and_paid


def to_cents(amount):
    return int((Decimal(amount) * 100).to_integral_value())


def money(cents):
    """12345 -> '123.45' (always 2 decimals, as a string so nothing is lost in JSON)."""
    sign = "-" if cents < 0 else ""
    cents = abs(cents)
    return f"{sign}{cents // 100}.{cents % 100:02d}"


def compute_summary(bill):
    """
    Everything the screen needs about money in one bill:
    who is in it, what each person paid / owes / is owed, and the payments that settle it.
    """
    members = {
        bu.user_id: bu.user.username
        for bu in BillUser.objects.filter(bill=bill).select_related("user")
    }
    entries = list(BillEntry.objects.filter(bill=bill).select_related("user").order_by("added_on", "id"))

    names = dict(members)
    for entry in entries:
        names.setdefault(entry.user_id, entry.user.username)

    rows = [(entry.id, entry.user_id, to_cents(entry.amount)) for entry in entries]
    paid, share, net = shares_and_paid(rows, members.keys())
    transfers = minimize_transfers(net)

    balances = [
        {
            "user_id": uid,
            "username": names[uid],
            "paid": money(paid[uid]),
            "share": money(share[uid]),
            "net": money(net[uid]),
        }
        for uid in sorted(net, key=lambda u: (-net[u], names[u].lower()))
    ]
    return {
        "members": [{"id": uid, "username": names[uid]} for uid in sorted(members, key=lambda u: names[u].lower())],
        "entries": entries,
        "names": names,
        "balances": balances,
        "transfers": transfers,  # [(from_id, to_id, cents)]
        "total_cents": sum(cents for _, _, cents in rows),
    }


def bill_payload(bill):
    """The full JSON for the bill page."""
    summary = compute_summary(bill)
    names = summary["names"]

    if bill.is_closed:
        # Closed bills show the fixed plan that was saved when the bill was closed.
        transfers = [
            {
                "id": t.id,
                "from_user_id": t.from_user_id,
                "from_user": names.get(t.from_user_id, t.from_user.username),
                "to_user_id": t.to_user_id,
                "to_user": names.get(t.to_user_id, t.to_user.username),
                "amount": money(to_cents(t.amount)),
                "is_paid": t.is_paid,
            }
            for t in bill.transfers.select_related("from_user", "to_user").order_by("id")
        ]
    else:
        # Open bills show a live suggestion that changes as expenses are added.
        transfers = [
            {
                "id": None,
                "from_user_id": src,
                "from_user": names[src],
                "to_user_id": dst,
                "to_user": names[dst],
                "amount": money(cents),
                "is_paid": False,
            }
            for src, dst, cents in summary["transfers"]
        ]

    return {
        "id": bill.id,
        "title": bill.title,
        "location": bill.location,
        "currency": bill.currency,
        "is_closed": bill.is_closed,
        "created_by": bill.created_by.username,
        "created_by_id": bill.created_by_id,
        "created_on": bill.created_on.date().isoformat(),
        "spend": money(summary["total_cents"]),
        "members": summary["members"],
        "entries": BillEntrySerializer(summary["entries"], many=True).data,
        "balances": summary["balances"],
        "transfers": transfers,
    }
