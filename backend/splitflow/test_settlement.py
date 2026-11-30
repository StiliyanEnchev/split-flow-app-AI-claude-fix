"""Tests for the money logic. Run with:  python -m unittest splitflow.test_settlement  (from backend/)"""
import random
import unittest

from .settlement import (
    EXACT_LIMIT,
    _greedy,
    compute_balances,
    minimize_transfers,
    shares_and_paid,
    split_equally,
)


def settled(net, transfers):
    """Apply the transfers to the balances; everyone must end at exactly 0."""
    after = dict(net)
    for src, dst, cents in transfers:
        assert cents > 0
        after[src] += cents
        after[dst] -= cents
    return all(v == 0 for v in after.values())


class SplitEqually(unittest.TestCase):
    def test_even(self):
        self.assertEqual(split_equally(3000, [1, 2, 3]), {1: 1000, 2: 1000, 3: 1000})

    def test_uneven_sums_exactly(self):
        shares = split_equally(1000, [1, 2, 3])
        self.assertEqual(sum(shares.values()), 1000)
        self.assertEqual(sorted(shares.values()), [333, 333, 334])

    def test_extra_cent_rotates(self):
        who = {max(split_equally(1000, [1, 2, 3], seed=s).items(), key=lambda kv: kv[1])[0] for s in range(3)}
        self.assertEqual(who, {1, 2, 3})

    def test_random_always_exact(self):
        rnd = random.Random(1)
        for _ in range(500):
            n = rnd.randint(1, 15)
            total = rnd.randint(1, 10_000_00)
            self.assertEqual(sum(split_equally(total, range(n), seed=rnd.randint(0, 99)).values()), total)


class Scenario(unittest.TestCase):
    def test_the_trip_from_the_brief(self):
        # Ana buys 3 tickets (60.00), Boyan pays dinner (90.00), Cvetan pays taxi (30.00); 3 friends.
        expenses = [(1, "ana", 6000), (2, "boyan", 9000), (3, "cvetan", 3000)]
        net = compute_balances(expenses, ["ana", "boyan", "cvetan"])
        self.assertEqual(net, {"ana": 6000 - 6000, "boyan": 9000 - 6000, "cvetan": 3000 - 6000})
        # each person's fair share is 60.00: Ana is even, Boyan is owed 30, Cvetan owes 30
        self.assertEqual(minimize_transfers(net), [("cvetan", "boyan", 3000)])

    def test_paid_and_share(self):
        paid, share, net = shares_and_paid([(1, 1, 3000)], [1, 2, 3])
        self.assertEqual(paid, {1: 3000, 2: 0, 3: 0})
        self.assertEqual(share, {1: 1000, 2: 1000, 3: 1000})
        self.assertEqual(net, {1: 2000, 2: -1000, 3: -1000})

    def test_nobody_paid_anything(self):
        self.assertEqual(minimize_transfers(compute_balances([], [1, 2, 3])), [])

    def test_payer_who_is_not_a_member_still_counts(self):
        net = compute_balances([(1, 9, 1000)], [1, 2])
        self.assertEqual(sum(net.values()), 0)
        self.assertIn(9, net)


class Minimize(unittest.TestCase):
    def test_exact_pairs_beat_greedy(self):
        # +5 +5 +3 -4 -4 -5: greedy needs 5 payments, optimum is 4... check we are never worse
        net = {"a": 5, "b": 5, "c": 3, "d": -4, "e": -4, "f": -5}
        out = minimize_transfers(net)
        self.assertTrue(settled(net, out))
        self.assertLessEqual(len(out), len(_greedy(net)))
        self.assertEqual(len(out), 4)  # {a,f} and {b,c,d,e}

    def test_random_groups_settle_exactly(self):
        rnd = random.Random(7)
        for _ in range(400):
            n = rnd.randint(2, 9)
            expenses = [(i, rnd.randrange(n), rnd.randint(1, 50_000)) for i in range(rnd.randint(1, 12))]
            net = compute_balances(expenses, range(n))
            self.assertEqual(sum(net.values()), 0)
            out = minimize_transfers(net)
            self.assertTrue(settled(net, out))
            nonzero = sum(1 for v in net.values() if v)
            self.assertLessEqual(len(out), max(nonzero - 1, 0))
            self.assertLessEqual(len(out), len(_greedy(net)))

    def test_matches_brute_force_optimum(self):
        """For tiny groups, try every way of splitting into zero-sum groups."""
        rnd = random.Random(3)

        def optimum(vals):
            n = len(vals)
            best = n  # all in one group would be n-1; start high
            def rec(rest, groups):
                nonlocal best
                if not rest:
                    best = min(best, len(vals) - groups)
                    return
                first, others = rest[0], rest[1:]
                from itertools import combinations
                for k in range(len(others) + 1):
                    for combo in combinations(range(len(others)), k):
                        chosen = [first] + [others[i] for i in combo]
                        if sum(vals[i] for i in chosen) == 0:
                            left = [others[i] for i in range(len(others)) if i not in combo]
                            rec(left, groups + 1)
            rec(list(range(n)), 0)
            return best

        for _ in range(150):
            n = rnd.randint(2, 7)
            vals = [rnd.randint(-6, 6) for _ in range(n - 1)]
            vals.append(-sum(vals))
            net = {i: v for i, v in enumerate(vals) if v}
            if not net:
                continue
            out = minimize_transfers(net)
            self.assertTrue(settled(net, out))
            self.assertEqual(len(out), optimum([net[k] for k in net]))

    def test_large_group_falls_back_to_greedy(self):
        n = EXACT_LIMIT + 5
        rnd = random.Random(11)
        vals = [rnd.randint(-900, 900) for _ in range(n - 1)]
        vals.append(-sum(vals))
        net = dict(enumerate(vals))
        out = minimize_transfers(net)
        self.assertTrue(settled(net, out))
        self.assertLessEqual(len(out), n - 1)


if __name__ == "__main__":
    unittest.main()
