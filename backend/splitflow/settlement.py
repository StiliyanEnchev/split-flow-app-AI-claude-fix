"""
Pure money logic for SplitFlow. No Django imports, so it is easy to test.

Everything is done in integer cents, so there are never rounding errors:
the shares of an expense always add up to exactly the amount paid.

Vocabulary
  net balance > 0  -> the group owes this person money (they paid more than their share)
  net balance < 0  -> this person owes the group money
"""

# Above this many people we fall back to a fast, near-optimal algorithm.
# 2**12 * 12 steps is instant; trips with more than 12 people are rare.
EXACT_LIMIT = 12


def split_equally(total_cents, participant_ids, seed=0):
    """
    Split `total_cents` equally between participants.

    Returns {participant_id: share_in_cents}. The shares always sum to exactly
    `total_cents`. When the amount does not divide evenly (e.g. 10.00 / 3), the
    extra cents go to different people for different expenses (rotated by
    `seed`, normally the expense id) so nobody always pays the extra cent.
    """
    ids = sorted(participant_ids)
    if not ids:
        raise ValueError("Cannot split between zero people")
    base, extra = divmod(total_cents, len(ids))
    shares = {pid: base for pid in ids}
    for k in range(extra):
        shares[ids[(seed + k) % len(ids)]] += 1
    return shares


def compute_balances(expenses, member_ids):
    """
    expenses: iterable of (expense_id, payer_id, amount_cents)
    member_ids: ids of everyone currently in the group

    Every expense is split equally between ALL participants, where participants
    are the current members plus anybody who paid for something (so money is
    never lost if somebody who paid is no longer listed as a member).

    Returns {person_id: net_cents}. The values always sum to zero.
    """
    expenses = list(expenses)
    participants = set(member_ids) | {payer for _, payer, _ in expenses}
    net = {pid: 0 for pid in participants}
    for expense_id, payer, cents in expenses:
        for pid, share in split_equally(cents, participants, seed=expense_id).items():
            net[pid] -= share
        net[payer] += cents
    return net


def shares_and_paid(expenses, member_ids):
    """Per person: how much they paid and what their fair share was (cents)."""
    expenses = list(expenses)
    net = compute_balances(expenses, member_ids)
    paid = {pid: 0 for pid in net}
    for _, payer, cents in expenses:
        paid[payer] += cents
    share = {pid: paid[pid] - net[pid] for pid in net}
    return paid, share, net


def _greedy(net):
    """Match the biggest debtor with the biggest creditor until everyone is settled."""
    creditors = sorted(([a, p] for p, a in net.items() if a > 0), key=lambda x: (-x[0], x[1]))
    debtors = sorted(([-a, p] for p, a in net.items() if a < 0), key=lambda x: (-x[0], x[1]))
    transfers = []
    while creditors and debtors:
        creditors.sort(key=lambda x: (-x[0], x[1]))
        debtors.sort(key=lambda x: (-x[0], x[1]))
        c, d = creditors[0], debtors[0]
        amount = min(c[0], d[0])
        transfers.append((d[1], c[1], amount))
        c[0] -= amount
        d[0] -= amount
        if c[0] == 0:
            creditors.pop(0)
        if d[0] == 0:
            debtors.pop(0)
    return transfers


def minimize_transfers(net):
    """
    Turn net balances into the smallest possible list of payments.

    Returns [(from_person, to_person, cents), ...] where `from_person` pays
    `to_person`.

    Idea: a group of k people whose balances sum to zero can always settle among
    themselves with k-1 payments. So the fewest payments overall is
    (people with a balance) - (maximum number of separate zero-sum groups).
    For small groups we find that maximum exactly with a bitmask DP;
    for big groups we use the greedy method (at most n-1 payments).
    """
    people = sorted(p for p, a in net.items() if a != 0)
    n = len(people)
    if n == 0:
        return []
    if n > EXACT_LIMIT:
        return _greedy({p: net[p] for p in people})

    amounts = [net[p] for p in people]
    full = (1 << n) - 1

    # sum_of[mask] = total of the balances in `mask`
    sum_of = [0] * (full + 1)
    for mask in range(1, full + 1):
        low = (mask & -mask).bit_length() - 1
        sum_of[mask] = sum_of[mask & (mask - 1)] + amounts[low]

    # best[mask] = max number of disjoint zero-sum groups inside `mask`
    best = [0] * (full + 1)
    pick = [0] * (full + 1)  # which person was removed to reach best[mask]
    for mask in range(1, full + 1):
        top, who = -1, 0
        for i in range(n):
            if mask >> i & 1:
                value = best[mask ^ (1 << i)]
                if value > top:
                    top, who = value, i
        best[mask] = top + (1 if sum_of[mask] == 0 else 0)
        pick[mask] = who

    # Walk down from the full group; each time the remaining set sums to zero,
    # the people removed since the last such point form one zero-sum group.
    groups, mask, current = [], full, 0
    while mask:
        who = pick[mask]
        current |= 1 << who
        mask ^= 1 << who
        if sum_of[mask] == 0:
            groups.append(current)
            current = 0

    transfers = []
    for group in groups:
        members = {people[i]: amounts[i] for i in range(n) if group >> i & 1}
        transfers.extend(_greedy(members))
    return transfers
