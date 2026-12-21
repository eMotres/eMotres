#!/usr/bin/env python3
"""
Tests for shop_service.py. Standard library only:

    python -m unittest discover -s shop-service -v

The VAT cases are deliberately the same ones as src/lib/pricing.test.ts. The
two implementations have to agree; if one drifts, a test fails here instead of
a customer being charged the wrong amount.
"""

import json
import os
import tempfile
import unittest
import unittest.mock
from pathlib import Path

# The module reads its configuration at import time, so point it at throwaway
# paths before importing it.
_TMP = tempfile.mkdtemp(prefix="shop-test-")
os.environ["SHOP_DB_PATH"] = str(Path(_TMP) / "shop.sqlite3")
os.environ["SHOP_CATALOGUE_PATH"] = str(Path(_TMP) / "catalogue.json")
os.environ.pop("ERP_BASE_URL", None)   # no ERP in tests
os.environ.pop("OSS_ACTIVE", None)

Path(os.environ["SHOP_CATALOGUE_PATH"]).write_text(
    json.dumps(
        {
            "items": [
                {
                    "sku": "CIANO14 40_12",
                    "title": "CIANO14 40_12",
                    "priceNetEur": 150,
                    "erpSku": "CIANO14 40_12",
                    "leadTime": "made to order (~1.5 months)",
                    "inStock": False,
                },
                {
                    "sku": "CIANO14 40_20",
                    "title": "CIANO14 40_20",
                    "priceNetEur": None,
                    "erpSku": "CIANO14 40_20",
                    "leadTime": "made to order (~1.5 months)",
                    "inStock": False,
                },
            ]
        }
    ),
    encoding="utf-8",
)

import shop_service as svc  # noqa: E402


def setUpModule() -> None:
    svc.CATALOGUE = svc.Catalogue(os.environ["SHOP_CATALOGUE_PATH"])
    svc.init_db()


CUSTOMER = {"email": "buyer@example.com", "name": "Buyer"}


def cart(country="SI", customer_type="consumer", qty=1, vat_ok=None, sku="CIANO14 40_12"):
    body = {
        "destinationCountry": country,
        "customerType": customer_type,
        "lines": [{"sku": sku, "quantity": qty}],
    }
    if vat_ok is not None:
        body["vatIdValidated"] = vat_ok
    return body


class VatRules(unittest.TestCase):
    def test_slovenia_is_standard_rate(self):
        t = svc.resolve_vat("SI", "consumer", None)
        self.assertEqual(t["rateBp"], svc.SI_STANDARD_VAT_BP)
        self.assertEqual(t["kind"], "domestic")

    def test_eu_consumer_pays_slovenian_rate_until_oss(self):
        self.assertFalse(svc.OSS_ACTIVE, "OSS must stay off until registered")
        t = svc.resolve_vat("DE", "consumer", None)
        self.assertEqual(t["rateBp"], svc.SI_STANDARD_VAT_BP)
        self.assertEqual(t["kind"], "eu-consumer-origin")

    def test_validated_business_is_reverse_charged(self):
        t = svc.resolve_vat("DE", "business", True)
        self.assertEqual(t["rateBp"], 0)
        self.assertEqual(t["kind"], "eu-business-reverse-charge")

    def test_failed_or_unchecked_vat_id_is_never_exempt(self):
        for validated in (False, None):
            t = svc.resolve_vat("DE", "business", validated)
            self.assertEqual(t["rateBp"], svc.SI_STANDARD_VAT_BP)
            self.assertNotEqual(t["kind"], "eu-business-reverse-charge")

    def test_export_needs_proof_and_a_human(self):
        t = svc.resolve_vat("US", "consumer", None)
        self.assertEqual(t["rateBp"], 0)
        self.assertEqual(t["kind"], "export")
        self.assertTrue(t["requiresProofOfExport"])
        self.assertTrue(t["requiresManualReview"])

    def test_oss_without_a_configured_rate_asks_for_a_human(self):
        svc.OSS_ACTIVE = True
        try:
            t = svc.resolve_vat("DE", "consumer", None)
            self.assertIsNone(t["rateBp"])
            self.assertEqual(t["kind"], "manual")
        finally:
            svc.OSS_ACTIVE = False

    def test_oss_with_a_configured_rate_uses_it(self):
        svc.OSS_ACTIVE = True
        svc.DESTINATION_RATES_BP["DE"] = 1900
        try:
            t = svc.resolve_vat("DE", "consumer", None)
            self.assertEqual(t["rateBp"], 1900)
            self.assertEqual(t["kind"], "eu-consumer-destination")
        finally:
            svc.OSS_ACTIVE = False
            svc.DESTINATION_RATES_BP.pop("DE", None)

    def test_malformed_oss_rates_are_ignored_not_guessed(self):
        self.assertEqual(svc._parse_rates("DE=1900,XX=10,AT=,=5"), {"DE": 1900})


class Arithmetic(unittest.TestCase):
    def test_rounding_is_half_away_from_zero(self):
        self.assertEqual(svc.vat_of(50, 2200), 11)
        self.assertEqual(svc.vat_of(25, 2200), 6)

    def test_formatting(self):
        self.assertEqual(svc.format_eur(18300), "€183.00")
        self.assertEqual(svc.format_eur(5), "€0.05")

    def test_vat_is_taken_on_the_line_total(self):
        self.assertEqual(svc.vat_of(3, svc.SI_STANDARD_VAT_BP), 1)


class Quoting(unittest.TestCase):
    def test_one_motor_to_slovenia(self):
        q = svc.build_quote(cart())
        self.assertEqual(q["netCents"], 15000)
        self.assertEqual(q["vatCents"], 3300)
        self.assertEqual(q["grossDisplay"], "€183.00")
        self.assertTrue(q["payable"])

    def test_two_motors(self):
        q = svc.build_quote(cart(qty=2))
        self.assertEqual(q["grossDisplay"], "€366.00")

    def test_quote_only_product_cannot_be_bought(self):
        with self.assertRaises(svc.Invalid) as ctx:
            svc.build_quote(cart(sku="CIANO14 40_20"))
        self.assertIn("request a quote", str(ctx.exception))

    def test_unknown_sku_is_rejected(self):
        with self.assertRaises(svc.Invalid):
            svc.build_quote(cart(sku="NOPE"))

    def test_bad_country_is_rejected(self):
        with self.assertRaises(svc.Invalid):
            svc.build_quote(cart(country="Slovenia"))

    def test_quantity_bounds(self):
        with self.assertRaises(svc.Invalid):
            svc.build_quote(cart(qty=0))
        with self.assertRaises(svc.Invalid):
            svc.build_quote(cart(qty=svc.MAX_QTY_PER_LINE + 1))

    def test_export_cart_is_not_payable(self):
        q = svc.build_quote(cart(country="US"))
        self.assertFalse(q["payable"])
        self.assertIn("manual-review", q["blockers"])

    def test_shipping_is_absent_until_it_is_quoted(self):
        self.assertIsNone(svc.build_quote(cart())["shipping"])


class Orders(unittest.TestCase):
    def test_order_is_created_and_readable(self):
        body = {**cart(), "requestId": "req-create-001", "customer": CUSTOMER}
        created = svc.create_order(body)
        self.assertFalse(created["replay"])

        order = svc.get_order(created["reference"], created["accessToken"])
        self.assertIsNotNone(order)
        self.assertEqual(order["status"], "awaiting_payment")
        self.assertEqual(order["grossCents"], 18300)
        self.assertEqual(len(order["lines"]), 1)

    def test_same_request_id_never_creates_a_second_order(self):
        body = {**cart(), "requestId": "req-idem-002", "customer": CUSTOMER}
        first = svc.create_order(body)
        second = svc.create_order(body)
        self.assertTrue(second["replay"])
        self.assertEqual(first["reference"], second["reference"])

        with svc.connect() as conn:
            count = conn.execute(
                "SELECT COUNT(*) FROM orders WHERE request_id = ?", ("req-idem-002",)
            ).fetchone()[0]
        self.assertEqual(count, 1)

    def test_a_wrong_token_looks_exactly_like_a_missing_order(self):
        body = {**cart(), "requestId": "req-token-003", "customer": CUSTOMER}
        created = svc.create_order(body)
        self.assertIsNone(svc.get_order(created["reference"], "wrong"))
        self.assertIsNone(svc.get_order(created["reference"], ""))
        self.assertIsNone(svc.get_order("EM-000000-XXXXXX", created["accessToken"]))

    def test_an_order_needs_a_valid_email(self):
        body = {**cart(), "requestId": "req-mail-004", "customer": {"email": "nope"}}
        with self.assertRaises(svc.Invalid):
            svc.create_order(body)

    def test_an_unpayable_cart_is_refused(self):
        body = {**cart(country="US"), "requestId": "req-us-005", "customer": CUSTOMER}
        with self.assertRaises(svc.Invalid):
            svc.create_order(body)

    def test_creating_an_order_queues_exactly_one_erp_event(self):
        body = {**cart(), "requestId": "req-outbox-006", "customer": CUSTOMER}
        svc.create_order(body)
        svc.create_order(body)  # replay
        with svc.connect() as conn:
            order_id = conn.execute(
                "SELECT id FROM orders WHERE request_id = ?", ("req-outbox-006",)
            ).fetchone()[0]
            rows = conn.execute(
                "SELECT kind, attempts, done_at FROM outbox WHERE order_id = ?", (order_id,)
            ).fetchall()
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["kind"], "order.created")
        self.assertIsNone(rows[0]["done_at"])


class Outbox(unittest.TestCase):
    def test_a_failing_push_backs_off_instead_of_dropping_the_event(self):
        body = {**cart(), "requestId": "req-retry-007", "customer": CUSTOMER}
        svc.create_order(body)

        # No ERP is configured, so every push fails.
        sent = svc.run_outbox_once()
        self.assertEqual(sent, 0)

        with svc.connect() as conn:
            row = conn.execute(
                "SELECT attempts, next_try_at, last_error, done_at FROM outbox"
                " WHERE event_key LIKE '%order.created'"
                " ORDER BY id DESC LIMIT 1"
            ).fetchone()
        self.assertGreaterEqual(row["attempts"], 1)
        self.assertIsNone(row["done_at"], "a failed event must stay queued")
        self.assertIn("ERP_BASE_URL", row["last_error"])
        self.assertGreater(row["next_try_at"], 0)


class SingleSignOn(unittest.TestCase):
    """
    The shop trusts AeroStator for who the buyer is, never the request body.
    These tests stand in for the AeroStator userinfo endpoint.
    """

    def setUp(self):
        svc._identity_cache.clear()
        self._saved_url = svc.AEROSTATOR_USERINFO_URL
        svc.AEROSTATOR_USERINFO_URL = "https://aerostator.test/userinfo"

    def tearDown(self):
        svc.AEROSTATOR_USERINFO_URL = self._saved_url
        svc._identity_cache.clear()

    def _answer(self, payload=None, http_status=None, unreachable=False):
        """Replace the network call with a canned AeroStator answer."""
        import io
        import urllib.error

        class FakeResponse(io.BytesIO):
            def __enter__(self):
                return self

            def __exit__(self, *a):
                return False

        def fake_urlopen(req, timeout=None):
            if unreachable:
                raise urllib.error.URLError("connection refused")
            if http_status:
                raise urllib.error.HTTPError(
                    req.full_url, http_status, "nope", {}, io.BytesIO(b"")
                )
            return FakeResponse(json.dumps(payload).encode())

        return unittest.mock.patch.object(svc.urllib.request, "urlopen", fake_urlopen)

    def test_a_signed_in_customer_is_taken_from_aerostator(self):
        account = {"sub": "user-42", "email": "vadim@example.com", "name": "V"}
        with self._answer(account):
            identity = svc.identity_from_token("tok-good")
        self.assertEqual(identity["sub"], "user-42")
        self.assertEqual(identity["email"], "vadim@example.com")
        self.assertEqual(identity["issuer"], svc.AEROSTATOR_ISSUER)

    def test_the_account_email_wins_over_whatever_the_browser_sent(self):
        account = {"sub": "user-42", "email": "real@example.com"}
        body = {
            **cart(),
            "requestId": "req-sso-001",
            "customer": {"email": "typed@example.com", "name": "Typed"},
        }
        with self._answer(account):
            identity = svc.identity_from_token("tok-good")
        created = svc.create_order(body, identity)

        with svc.connect() as conn:
            row = conn.execute(
                "SELECT customer FROM orders WHERE reference = ?", (created["reference"],)
            ).fetchone()
        stored = json.loads(row["customer"])
        self.assertEqual(stored["email"], "real@example.com")
        self.assertEqual(stored["account"], {"issuer": svc.AEROSTATOR_ISSUER, "sub": "user-42"})

    def test_a_signed_in_customer_need_not_retype_an_email(self):
        account = {"sub": "user-7", "email": "known@example.com", "name": "Known"}
        body = {**cart(), "requestId": "req-sso-002"}  # no customer block at all
        with self._answer(account):
            identity = svc.identity_from_token("tok-good")
        created = svc.create_order(body, identity)
        self.assertFalse(created["replay"])

    def test_a_rejected_token_is_an_error_not_an_anonymous_buyer(self):
        with self._answer(http_status=401):
            with self.assertRaises(svc.AuthError):
                svc.identity_from_token("tok-forged")

    def test_an_unreachable_aerostator_never_reads_as_signed_out(self):
        with self._answer(unreachable=True):
            with self.assertRaises(svc.AuthError):
                svc.identity_from_token("tok-good")

    def test_an_answer_without_a_subject_is_refused(self):
        with self._answer({"email": "nobody@example.com"}):
            with self.assertRaises(svc.AuthError):
                svc.identity_from_token("tok-odd")

    def test_sign_in_is_unavailable_until_the_endpoint_exists(self):
        svc.AEROSTATOR_USERINFO_URL = ""
        self.assertFalse(svc.sso_available())
        with self.assertRaises(svc.AuthError):
            svc.identity_from_token("tok-good")

    def test_the_identity_is_cached_so_a_checkout_does_not_hammer_aerostator(self):
        calls = []

        account = {"sub": "user-9", "email": "cache@example.com"}
        with self._answer(account):
            first = svc.identity_from_token("tok-cache")
        # The second call must not need the network at all.
        with unittest.mock.patch.object(
            svc.urllib.request, "urlopen", lambda *a, **k: calls.append(1)
        ):
            second = svc.identity_from_token("tok-cache")
        self.assertEqual(first, second)
        self.assertEqual(calls, [])

    def test_bearer_parsing(self):
        self.assertEqual(svc.bearer_of({"Authorization": "Bearer abc"}), "abc")
        self.assertEqual(svc.bearer_of({"Authorization": "bearer abc"}), "abc")
        self.assertEqual(svc.bearer_of({"Authorization": "Basic abc"}), "")
        self.assertEqual(svc.bearer_of({}), "")


if __name__ == "__main__":
    unittest.main(verbosity=2)
