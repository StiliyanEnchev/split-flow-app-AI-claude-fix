"""
End-to-end API tests. Run from backend/ with:   python manage.py test
(The pure maths is tested separately in test_settlement.py.)
"""
from rest_framework.test import APIClient
from django.test import TestCase


def signup(name):
    client = APIClient()
    resp = client.post(
        "/accounts/create/",
        {"username": name, "email": f"{name}@example.com", "password": "password123"},
        format="json",
    )
    assert resp.status_code == 201, resp.content
    client.credentials(HTTP_AUTHORIZATION="Bearer " + resp.data["token"])
    return client, resp.data["user_id"]


class AuthTests(TestCase):
    def test_api_needs_a_token(self):
        self.assertEqual(APIClient().get("/splitflow/bills/").status_code, 401)

    def test_login_and_wrong_password(self):
        signup("ana")
        ok = APIClient().post("/accounts/login/", {"email": "ANA@example.com", "password": "password123"}, format="json")
        self.assertEqual(ok.status_code, 200)
        self.assertIn("token", ok.data)
        bad = APIClient().post("/accounts/login/", {"email": "ana@example.com", "password": "nope"}, format="json")
        self.assertEqual(bad.status_code, 401)

    def test_password_hash_is_never_returned(self):
        ana, _ = signup("ana")
        resp = ana.get("/accounts/me/")
        self.assertNotIn("password", resp.data)


class TripTests(TestCase):
    def setUp(self):
        self.ana, self.ana_id = signup("ana")
        self.boyan, self.boyan_id = signup("boyan")
        self.cvetan, self.cvetan_id = signup("cvetan")
        self.outsider, _ = signup("dido")

        resp = self.ana.post("/splitflow/bills/", {"title": "Milano", "location": "Italy", "currency": "EUR"}, format="json")
        self.assertEqual(resp.status_code, 201, resp.content)
        self.bill = resp.data["id"]
        self.url = f"/splitflow/bills/{self.bill}/"
        for who in ("boyan", "cvetan"):
            added = self.ana.post(self.url + "members/", {"identifier": who}, format="json")
            self.assertEqual(added.status_code, 201, added.content)

    def pay(self, client, amount, notes):
        resp = client.post(self.url + "entries/", {"amount": amount, "notes": notes}, format="json")
        self.assertEqual(resp.status_code, 201, resp.content)
        return resp.data["id"]

    def test_full_trip(self):
        self.pay(self.ana, "60.00", "3 tickets")
        self.pay(self.boyan, "90.00", "dinner")
        self.pay(self.cvetan, "30.00", "taxi")

        data = self.ana.get(self.url).data
        self.assertEqual(data["spend"], "180.00")
        nets = {b["username"]: b["net"] for b in data["balances"]}
        self.assertEqual(nets, {"ana": "0.00", "boyan": "30.00", "cvetan": "-30.00"})
        self.assertEqual(len(data["transfers"]), 1)
        self.assertEqual(
            (data["transfers"][0]["from_user"], data["transfers"][0]["to_user"], data["transfers"][0]["amount"]),
            ("cvetan", "boyan", "30.00"),
        )

        # only the creator can close
        self.assertEqual(self.boyan.post(self.url + "close/").status_code, 403)
        closed = self.ana.post(self.url + "close/")
        self.assertEqual(closed.status_code, 200, closed.content)
        self.assertTrue(closed.data["is_closed"])
        transfer_id = closed.data["transfers"][0]["id"]
        self.assertIsNotNone(transfer_id)

        # closed bills are locked
        self.assertEqual(self.ana.post(self.url + "entries/", {"amount": "5", "notes": "x"}, format="json").status_code, 400)

        # a person outside the payment can't mark it paid; the payer can
        self.assertEqual(self.ana.post(f"/splitflow/transfers/{transfer_id}/paid/", {"is_paid": True}, format="json").status_code, 403)
        paid = self.cvetan.post(f"/splitflow/transfers/{transfer_id}/paid/", {"is_paid": True}, format="json")
        self.assertEqual(paid.status_code, 200, paid.content)
        self.assertTrue(paid.data["transfers"][0]["is_paid"])

        # once something is paid the bill can't be reopened
        self.assertEqual(self.ana.post(self.url + "reopen/").status_code, 400)

    def test_reopen_before_anyone_paid(self):
        self.pay(self.ana, "30.00", "tickets")
        self.ana.post(self.url + "close/")
        reopened = self.ana.post(self.url + "reopen/")
        self.assertEqual(reopened.status_code, 200, reopened.content)
        self.assertFalse(reopened.data["is_closed"])

    def test_non_members_cannot_see_or_change_anything(self):
        entry = self.pay(self.ana, "10.00", "coffee")
        self.assertEqual(self.outsider.get(self.url).status_code, 404)
        self.assertEqual(self.outsider.post(self.url + "entries/", {"amount": "1", "notes": "x"}, format="json").status_code, 404)
        self.assertEqual(self.outsider.delete(f"/splitflow/entries/{entry}/").status_code, 404)
        self.assertEqual(self.outsider.get("/splitflow/bills/").data, [])

    def test_only_the_payer_can_change_an_expense(self):
        entry = self.pay(self.ana, "10.00", "coffee")
        self.assertEqual(self.boyan.delete(f"/splitflow/entries/{entry}/").status_code, 403)
        self.assertEqual(self.ana.patch(f"/splitflow/entries/{entry}/", {"amount": "12.00"}, format="json").status_code, 200)
        self.assertEqual(self.ana.delete(f"/splitflow/entries/{entry}/").status_code, 204)

    def test_rejects_bad_amounts_and_unknown_people(self):
        for bad in ("0", "-5", "abc"):
            resp = self.ana.post(self.url + "entries/", {"amount": bad, "notes": "x"}, format="json")
            self.assertEqual(resp.status_code, 400, bad)
        self.assertEqual(self.ana.post(self.url + "members/", {"identifier": "nobody"}, format="json").status_code, 404)
        self.assertEqual(self.ana.post(self.url + "members/", {"identifier": "boyan"}, format="json").status_code, 400)

    def test_cannot_leave_an_open_bill_you_paid_into(self):
        self.pay(self.boyan, "20.00", "lunch")
        resp = self.boyan.post("/splitflow/bills/leave/", {"bill_ids": [self.bill]}, format="json")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["left"], [])
        self.assertEqual(len(resp.data["blocked"]), 1)
        # cvetan never paid, so cvetan can leave
        resp = self.cvetan.post("/splitflow/bills/leave/", {"bill_ids": [self.bill]}, format="json")
        self.assertEqual(resp.data["left"], [self.bill])
