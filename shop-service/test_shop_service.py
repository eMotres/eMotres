#!/usr/bin/env python3
"""
Tests for shop_service.py. Standard library only:

    python -m unittest discover -s shop-service -v

The VAT cases are deliberately the same ones as src/lib/pricing.test.ts. The
two implementations have to agree; if one drifts, a test fails here instead of
a customer being charged the wrong amount.
"""

import http.client
import json
import os
import ssl
import tempfile
import threading
import time
import unittest
import unittest.mock
from concurrent.futures import ThreadPoolExecutor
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
                    "title": "CIANO14 40_12 — Compact High-Torque Motor",
                    "titleZh": "CIANO14 40_12 — 紧凑型高扭矩电机",
                    "priceNetEur": 150,
                    "erpSku": "CIANO14 40_12",
                    "leadTime": "made to order (~1.5 months)",
                    "inStock": False,
                    "packaging": {
                        "weightKg": 0.5,
                        "lengthMm": 150,
                        "widthMm": 120,
                        "heightMm": 100,
                    },
                },
                {
                    "sku": "CIANO14 40_20",
                    "title": "CIANO14 40_20 — High-Voltage Compact Motor",
                    "titleZh": "CIANO14 40_20 — 高压紧凑型电机",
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

HOME = {"line1": "Teststrasse 1", "postcode": "10115", "city": "Town"}


def place(body, identity=None):
    """Order the way the checkout does: with the total the buyer was shown and,
    for a company, what the form asks of one."""
    body = {**body, "customer": {
        "address": {**HOME, "country": body["destinationCountry"]}, **body["customer"]}}
    if body.get("customerType") == "business":
        body = {"purpose": "resale", "businessDeclaration": True,
                "termsVersion": svc.TERMS_VERSION, **body,
                "customer": {"company": "Example GmbH", **body["customer"]}}
        if body["destinationCountry"] == "SI" and not body.get("vatId"):
            with fake_vies("valid", "SI", "22399933"):
                return place({**body, "vatId": "SI22399933"}, identity)
    if "agreedGrossCents" not in body:
        quoted = body if body.get("vatId") else {
            **body, "vatId": (body.get("customer") or {}).get("vatId", "")}
        body = {**body, "agreedGrossCents": svc.build_quote(quoted)["grossCents"]}
    return svc.create_order(body, identity)


REAL_ON_HAND = svc.erp_on_hand_strict  # the tests below stand in for it


def setUpModule() -> None:
    # A full shelf unless a test says otherwise; there is no ERP here to ask.
    shelf = unittest.mock.patch.object(svc, "erp_on_hand_strict", return_value=100000.0)
    shelf.start()
    unittest.addModuleCleanup(shelf.stop)
    # Most tests below are about the shop as it sells to anybody. What the owner
    # decided on 2026-12-22 is tested in CompaniesOnly.
    svc.ORDERS_OPEN = svc.SELL_TO_CONSUMERS = True
    svc.CATALOGUE = svc.Catalogue(os.environ["SHOP_CATALOGUE_PATH"])
    svc.init_db()
    svc.load_terms()


CUSTOMER = {"email": "buyer@example.com", "name": "Buyer", "phone": "+386 40 123 456"}

# A fixed carrier answer: €12.00 net. Tests must never call Eurosender.
SHIPPING_OPTION = {
    "service": "standard",
    "courierId": 1,
    "estimatedDays": "3",
    "grossCents": 1464,
    "netCents": 1200,
    "minPickupDate": "2026-12-22",
}


def fake_shipping(options=None, fail=None):
    """Stand in for Eurosender. `fail` makes every quote unavailable."""
    def _quote(packages, destination):
        if fail:
            raise svc.eurosender.ShippingUnavailable(fail)
        return list(options or [SHIPPING_OPTION])

    return unittest.mock.patch.object(svc.eurosender, "quote", _quote)


def fake_vies(status="valid", country="DE", number="123456789"):
    """
    Stand in for VIES. Tests must never call the European Commission.

    It also empties the cache: the cache is keyed on the VAT id alone — which
    is right in production — so without this one test's answer would decide
    the next test's rate.
    """
    with svc.connect() as conn:
        conn.execute("DELETE FROM vies_cache")

    def _check(raw):
        return {
            "status": status,
            "country": country,
            "number": number,
            "name": "Example GmbH" if status == "valid" else None,
            "address": None,
            "detail": status,
        }

    return unittest.mock.patch.object(svc.vies, "check", _check)


def cart(country="SI", customer_type="consumer", qty=1, vat_id=None, sku="CIANO14 40_12"):
    body = {
        "destinationCountry": country,
        "customerType": customer_type,
        "lines": [{"sku": sku, "quantity": qty}],
    }
    if vat_id is not None:
        body["vatId"] = vat_id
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
        with fake_shipping():
            q = svc.build_quote(cart())
        # €150 goods + €12 carriage, both at 22 %.
        self.assertEqual(q["netCents"], 16200)
        self.assertEqual(q["vatCents"], 3564)
        self.assertEqual(q["grossDisplay"], "€197.64")
        self.assertTrue(q["payable"])
        self.assertEqual(q["shipping"]["netCents"], 1200)

    def test_two_motors(self):
        with fake_shipping():
            q = svc.build_quote(cart(qty=2))
        # €300 goods + €12 carriage at 22 %.
        self.assertEqual(q["grossDisplay"], "€380.64")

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
        with fake_shipping():
            q = svc.build_quote(cart(country="US"))
        self.assertFalse(q["payable"])
        self.assertIn("manual-review", q["blockers"])

    def test_without_a_carrier_rate_nothing_is_payable(self):
        with fake_shipping(fail="EUROSENDER_API_KEY is not configured"):
            q = svc.build_quote(cart())
        self.assertIsNone(q["shipping"])
        self.assertFalse(q["payable"], "a total without carriage is not a total")
        self.assertIn("shipping-unquoted", q["blockers"])
        self.assertIn("EUROSENDER_API_KEY", q["shippingError"])


class Orders(unittest.TestCase):
    def test_order_is_created_and_readable(self):
        body = {**cart(), "requestId": "req-create-001", "customer": CUSTOMER}
        with fake_shipping():
            created = place(body)
        self.assertFalse(created["replay"])

        order = svc.get_order(created["reference"], created["accessToken"])
        self.assertIsNotNone(order)
        self.assertEqual(order["status"], "awaiting_payment")
        # €150 goods + €12 carriage, both at 22 %: the stored total is what
        # the customer will be asked to pay, carriage included.
        self.assertEqual(order["grossCents"], 19764)
        self.assertEqual(len(order["lines"]), 1)

    def test_same_request_id_never_creates_a_second_order(self):
        body = {**cart(), "requestId": "req-idem-002", "customer": CUSTOMER}
        with fake_shipping():
            first = place(body)
            second = place(body)
        self.assertTrue(second["replay"])
        self.assertEqual(first["reference"], second["reference"])

        with svc.connect() as conn:
            count = conn.execute(
                "SELECT COUNT(*) FROM orders WHERE request_id = ?", ("req-idem-002",)
            ).fetchone()[0]
        self.assertEqual(count, 1)

    def test_a_wrong_token_looks_exactly_like_a_missing_order(self):
        body = {**cart(), "requestId": "req-token-003", "customer": CUSTOMER}
        with fake_shipping():
            created = place(body)
        self.assertIsNone(svc.get_order(created["reference"], "wrong"))
        self.assertIsNone(svc.get_order(created["reference"], ""))
        self.assertIsNone(svc.get_order("EM-000000-XXXXXX", created["accessToken"]))

    def test_an_order_needs_a_valid_email(self):
        body = {**cart(), "requestId": "req-mail-004", "customer": {"email": "nope"}}
        with fake_shipping(), self.assertRaises(svc.Invalid):
            place(body)

    def test_an_order_goes_to_the_country_it_was_priced_for(self):
        """VAT and carriage follow destinationCountry, the parcel and the papers
        follow the address. One order cannot be both."""
        address = {"line1": "Teststrasse 1", "postcode": "10115", "city": "Berlin",
                   "country": "DE"}
        with fake_shipping():
            for wrong in (
                {**address},                        # priced for Slovenia, sent to Germany
                {**address, "country": ""},
                {**address, "country": "SI", "line1": " "},
                {**address, "country": "SI", "postcode": ""},
                {**address, "country": "SI", "city": None},
                "Teststrasse 1, 10115 Berlin",
                None,
            ):
                with self.subTest(address=wrong), self.assertRaises(svc.Invalid):
                    place({**cart(), "requestId": "req-address-001",
                           "customer": {**CUSTOMER, "address": wrong}})
            with self.assertRaises(svc.Invalid):
                place({**cart(), "requestId": "req-address-001",
                       "customer": {**CUSTOMER, "name": " "}})
            made = place({**cart(), "requestId": "req-address-001", "customer": {
                **CUSTOMER, "address": {**address, "country": "si", "line1": " Ulica  1\n"}}})
        order = svc.get_order(made["reference"], made["accessToken"])
        self.assertEqual(order["customer"]["address"], {
            "line1": "Ulica 1", "postcode": "10115", "city": "Berlin", "country": "SI"})

    def test_an_unpayable_cart_is_refused(self):
        body = {**cart(country="US"), "requestId": "req-us-005", "customer": CUSTOMER}
        with fake_shipping(), self.assertRaises(svc.Invalid):
            place(body)

    def test_creating_an_order_queues_exactly_one_erp_event(self):
        body = {**cart(), "requestId": "req-outbox-006", "customer": CUSTOMER}
        with fake_shipping():
            place(body)
            place(body)  # replay
        with svc.connect() as conn:
            order_id = conn.execute(
                "SELECT id FROM orders WHERE request_id = ?", ("req-outbox-006",)
            ).fetchone()[0]
            rows = conn.execute(
                "SELECT kind, attempts, done_at FROM outbox WHERE order_id = ?", (order_id,)
            ).fetchall()
        kinds = sorted(r["kind"] for r in rows)
        # One hand-off to the ERP and one confirmation to the customer — and
        # the replay adds neither a second order nor a second of either.
        self.assertEqual(kinds, ["order.confirmation", "order.created"])
        created = next(r for r in rows if r["kind"] == "order.created")
        self.assertIsNone(created["done_at"])


class Outbox(unittest.TestCase):
    def test_a_failing_push_backs_off_instead_of_dropping_the_event(self):
        body = {**cart(), "requestId": "req-retry-007", "customer": CUSTOMER}
        with fake_shipping():
            place(body)

        # No ERP is configured, so the ERP push fails. (The confirmation in the
        # same sweep does not: with mail off it is logged, not retried.)
        svc.run_outbox_once()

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


class AnEventThatBreaks(unittest.TestCase):
    def test_it_does_not_hold_up_the_other_orders(self):
        """An error nobody expected used to end the sweep before the next event,
        and the same event came first again in every later sweep."""
        with svc.connect() as conn:
            conn.execute("UPDATE outbox SET done_at = 'x' WHERE done_at IS NULL")
        with fake_shipping():
            bad = place({**cart(), "requestId": "req-breaks-001", "customer": CUSTOMER})
            place({**cart(), "requestId": "req-breaks-002", "customer": CUSTOMER})
        done = []

        def push(row):
            if bad["reference"] in row["payload"]:
                raise TypeError("nobody expected this")
            done.append(row["kind"])

        with unittest.mock.patch.object(svc, "push_event", push), \
                self.assertLogs(svc.log, "ERROR"):
            svc.run_outbox_once()
        self.assertEqual(sorted(done), ["order.confirmation", "order.created"])
        with svc.connect() as conn:
            waiting = conn.execute("SELECT * FROM outbox WHERE done_at IS NULL").fetchall()
        self.assertEqual(len(waiting), 2, "a failed event must stay queued")
        for row in waiting:
            self.assertEqual(row["attempts"], 1)
            self.assertGreater(row["next_try_at"], time.time())
            self.assertIn("nobody expected this", row["last_error"])


class SingleSignOn(unittest.TestCase):
    """
    The shop trusts AeroStator for who the buyer is, never the request body.
    These tests stand in for the AeroStator userinfo endpoint.
    """

    def setUp(self):
        self._saved_url = svc.AEROSTATOR_USERINFO_URL
        svc.AEROSTATOR_USERINFO_URL = "https://aerostator.test/userinfo"

    def tearDown(self):
        svc.AEROSTATOR_USERINFO_URL = self._saved_url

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
            "customer": {"email": "typed@example.com", "name": "Typed", "phone": "+38640123456"},
        }
        with self._answer(account):
            identity = svc.identity_from_token("tok-good")
        with fake_shipping():
            created = place(body, identity)

        with svc.connect() as conn:
            row = conn.execute(
                "SELECT customer FROM orders WHERE reference = ?", (created["reference"],)
            ).fetchone()
        stored = json.loads(row["customer"])
        self.assertEqual(stored["email"], "real@example.com")
        self.assertEqual(stored["account"], {"issuer": svc.AEROSTATOR_ISSUER, "sub": "user-42"})

    def test_a_signed_in_customer_need_not_retype_an_email(self):
        account = {"sub": "user-7", "email": "known@example.com", "name": "Known"}
        body = {**cart(), "requestId": "req-sso-002",
                "customer": {"phone": "+38640123456"}}  # the account has no phone
        with self._answer(account):
            identity = svc.identity_from_token("tok-good")
        with fake_shipping():
            created = place(body, identity)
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

    def test_a_session_that_ended_is_not_remembered(self):
        with self._answer({"sub": "user-9", "email": "u@example.com"}):
            svc.identity_from_token("tok-9")
        with self._answer(http_status=401), self.assertRaises(svc.AuthError):
            svc.identity_from_token("tok-9")

    def test_bearer_parsing(self):
        self.assertEqual(svc.bearer_of({"Authorization": "Bearer abc"}), "abc")
        self.assertEqual(svc.bearer_of({"Authorization": "bearer abc"}), "abc")
        self.assertEqual(svc.bearer_of({"Authorization": "Basic abc"}), "")
        self.assertEqual(svc.bearer_of({}), "")


class EurosenderClient(unittest.TestCase):
    """
    The carrier client. These cases are the ones where a mistake costs money:
    rounding a parcel down, trusting a non-euro rate, or inventing a price
    when the carrier says nothing.
    """

    PACKAGING = {"weightKg": 0.5, "lengthMm": 155, "widthMm": 121, "heightMm": 100}

    _DEFAULT = object()

    def _line(self, packaging=_DEFAULT, quantity=1, net_cents=15000):
        return {
            "sku": "CIANO14 40_12",
            "quantity": quantity,
            "netCents": net_cents,
            "packaging": self.PACKAGING if packaging is self._DEFAULT else packaging,
        }

    def test_millimetres_become_centimetres_rounded_up(self):
        # 155 mm must not be sent as 15 cm: a parcel declared smaller than it
        # is buys a rate the courier will not honour.
        pkg = svc.eurosender.build_packages([self._line()])[0]
        self.assertEqual(pkg["length"], 16)
        self.assertEqual(pkg["width"], 13)
        self.assertEqual(pkg["height"], 10)
        self.assertEqual(pkg["weight"], 1.0)   # 0.5 kg is under the carrier's minimum
        self.assertEqual(pkg["quantity"], 1)
        self.assertEqual(pkg["value"], 150)

    def test_unmeasured_packaging_stops_the_quote(self):
        with self.assertRaises(svc.eurosender.ShippingUnavailable):
            svc.eurosender.build_packages([self._line(packaging=None)])

    def test_partly_measured_packaging_stops_the_quote(self):
        half = {"weightKg": 0.5, "lengthMm": 150, "widthMm": None, "heightMm": 100}
        with self.assertRaises(svc.eurosender.ShippingUnavailable) as ctx:
            svc.eurosender.build_packages([self._line(packaging=half)])
        self.assertIn("widthMm", str(ctx.exception))

    def test_no_api_key_means_no_rate_rather_than_a_free_one(self):
        with unittest.mock.patch.object(svc.eurosender, "API_KEY", ""):
            with self.assertRaises(svc.eurosender.ShippingUnavailable):
                svc.eurosender.quote([{"parcelId": "A1"}], {"country": "SI"})

    def _carrier(self, payload):
        import io

        class FakeResponse(io.BytesIO):
            def __enter__(self):
                return self

            def __exit__(self, *a):
                return False

        return unittest.mock.patch.object(
            svc.eurosender.urllib.request,
            "urlopen",
            lambda req, timeout=None: FakeResponse(json.dumps(payload).encode()),
        )

    def test_options_come_back_cheapest_first_in_cents(self):
        payload = {
            "options": {
                "serviceTypes": [
                    {"name": "express", "edt": "1",
                     "price": {"original": {"currencyCode": "EUR", "net": 30.0, "gross": 36.6}}},
                    {"name": "standard", "edt": "3",
                     "price": {"original": {"currencyCode": "EUR", "net": 12.0, "gross": 14.64}}},
                ]
            }
        }
        with unittest.mock.patch.object(svc.eurosender, "API_KEY", "k"), self._carrier(payload):
            options = svc.eurosender.quote([{"parcelId": "A1"}], {"country": "DE"})
        self.assertEqual([o["service"] for o in options], ["standard", "express"])
        self.assertEqual(options[0]["netCents"], 1200)
        self.assertEqual(options[0]["grossCents"], 1464)

    def test_a_parcel_shop_rate_is_not_offered_for_a_street_address(self):
        price = {"original": {"currencyCode": "EUR", "net": 5.0, "gross": 6.1}}
        payload = {"options": {"serviceTypes": [
            {"name": "selection", "serviceSubtype": "door_to_shop", "price": price},
            {"name": "regular_plus", "serviceSubtype": "door_to_door",
             "price": {"original": {"currencyCode": "EUR", "net": 12.0, "gross": 14.64}}},
        ]}}
        with unittest.mock.patch.object(svc.eurosender, "API_KEY", "k"), self._carrier(payload):
            options = svc.eurosender.quote([{"parcelId": "A1"}], {"country": "DE"})
        self.assertEqual([o["service"] for o in options], ["regular_plus"])

    def test_a_rate_in_another_currency_is_ignored(self):
        payload = {
            "options": {
                "serviceTypes": [
                    {"name": "standard",
                     "price": {"original": {"currencyCode": "USD", "net": 10.0, "gross": 12.0}}}
                ]
            }
        }
        with unittest.mock.patch.object(svc.eurosender, "API_KEY", "k"), self._carrier(payload):
            with self.assertRaises(svc.eurosender.ShippingUnavailable):
                svc.eurosender.quote([{"parcelId": "A1"}], {"country": "US"})

    def test_an_empty_answer_is_an_error_not_free_shipping(self):
        with unittest.mock.patch.object(svc.eurosender, "API_KEY", "k"), self._carrier({"options": {"serviceTypes": []}}):
            with self.assertRaises(svc.eurosender.ShippingUnavailable):
                svc.eurosender.quote([{"parcelId": "A1"}], {"country": "DE"})

    def test_a_parcel_declares_one_motor_not_the_whole_line(self):
        # Eurosender multiplies `value` by `quantity`. Declaring the line total
        # per parcel would insure three motors in each of three boxes.
        packages = svc.eurosender.build_packages([
            {
                "sku": "CIANO14 40_12",
                "quantity": 3,
                "unitNetCents": 15000,
                "netCents": 45000,
                "packaging": {"weightKg": 0.145, "lengthMm": 100, "widthMm": 100, "heightMm": 90},
            }
        ])
        self.assertEqual(len(packages), 1)
        self.assertEqual(packages[0]["quantity"], 3)
        self.assertEqual(packages[0]["value"], 150)
        # Eurosender's smallest parcel is 15 x 11 x 1 cm and 1 kg; a 10 x 10 x 9
        # box is declared at that size rather than refused.
        self.assertEqual(packages[0]["weight"], 1.0)
        self.assertEqual(
            (packages[0]["length"], packages[0]["width"], packages[0]["height"]),
            (15, 11, 9),
        )

    # The 40-series as it is sold: the retail box, up to four in a mailer.
    BOXED = {"weightKg": 0.2, "lengthMm": 81, "widthMm": 51, "heightMm": 51, "perMailer": 4}

    def _pack(self, *lines):
        return svc.eurosender.build_packages([
            {"sku": sku, "quantity": n, "unitNetCents": cents, "netCents": cents * n,
             "packaging": self.BOXED}
            for sku, n, cents in lines
        ])

    def _sides(self, pkg):
        return pkg["length"], pkg["width"], pkg["height"]

    def test_up_to_four_motors_share_one_mailer(self):
        for n, sides in ((1, (15, 11, 8)), (2, (15, 11, 8)), (3, (19, 13, 8)), (4, (19, 13, 8))):
            packages = self._pack(("CIANO14 40_20", n, 15000))
            self.assertEqual(len(packages), 1, n)
            self.assertEqual(packages[0]["quantity"], 1, n)
            self.assertEqual(packages[0]["value"], 150 * n, n)
            self.assertEqual(packages[0]["weight"], 1.0, n)
            self.assertEqual(self._sides(packages[0]), sides, n)

    def test_two_models_go_in_the_same_mailer(self):
        packages = self._pack(("CIANO14 40_12", 1, 10000), ("CIANO14 40_20", 2, 15000))
        self.assertEqual(len(packages), 1)
        self.assertEqual(packages[0]["value"], 400)

    def test_a_fifth_motor_opens_a_second_mailer(self):
        packages = self._pack(("CIANO14 40_20", 5, 15000))
        self.assertEqual([(p["quantity"], p["value"]) for p in packages], [(1, 600), (1, 150)])
        self.assertEqual(len({p["parcelId"] for p in packages}), 2)

    def test_mailers_that_are_alike_are_one_line(self):
        packages = self._pack(("CIANO14 40_20", 8, 15000))
        self.assertEqual([(p["quantity"], p["value"]) for p in packages], [(2, 600)])

    def test_a_boxed_product_keeps_its_own_parcel(self):
        packages = svc.eurosender.build_packages([
            self._line(),
            {"sku": "CIANO14 40_20", "quantity": 2, "unitNetCents": 15000,
             "netCents": 30000, "packaging": self.BOXED},
        ])
        self.assertEqual([p["value"] for p in packages], [150, 300])

    def test_a_fractional_weight_is_sent_as_is_by_default(self):
        # Above the 1 kg minimum there is nothing to round.
        self.assertFalse(svc.eurosender.ROUND_WEIGHT_UP)
        self.assertEqual(svc.eurosender._weight(1.245), 1.245)
        self.assertEqual(svc.eurosender._weight(0.145), 1.0)

    def test_rounding_up_is_available_and_only_rounds_up(self):
        # The fallback for a carrier that refuses fractions: never down, and
        # never below one kilogram.
        with unittest.mock.patch.object(svc.eurosender, "ROUND_WEIGHT_UP", True):
            self.assertEqual(svc.eurosender._weight(0.145), 1.0)
            self.assertEqual(svc.eurosender._weight(1.0), 1.0)
            self.assertEqual(svc.eurosender._weight(1.2), 2.0)
            self.assertEqual(svc.eurosender._weight(3.0), 3.0)

    def test_the_sandbox_is_the_default_host(self):
        # A wrong environment must cost a wrong quote, never a real booking.
        self.assertIn("sandbox", svc.eurosender.BASE_URL)

    def test_carriage_is_reverse_charged_with_the_goods(self):
        body = cart(country="DE", customer_type="business", vat_id="DE123456789")
        with fake_shipping(), fake_vies("valid", "DE"):
            q = svc.build_quote(body)
        self.assertEqual(q["vatCents"], 0)
        self.assertEqual(q["shipping"]["vatCents"], 0)
        self.assertEqual(q["netCents"], 16200)


class VatIdIsCheckedNotBelieved(unittest.TestCase):
    """
    The rate is ours to decide, not the browser's. Each of these was a way to
    buy VAT-free by editing a request before the VIES check existed.
    """

    def test_a_browser_claiming_validation_is_ignored(self):
        body = cart(country="DE", customer_type="business")
        body["vatIdValidated"] = True          # the old back door
        body["vatId"] = "DE123456789"
        with fake_shipping(), fake_vies("invalid", "DE"):
            q = svc.build_quote(body)
        self.assertNotEqual(q["vatTreatment"]["kind"], "eu-business-reverse-charge")
        self.assertGreater(q["vatCents"], 0)

    def test_a_vies_valid_id_in_the_delivery_country_is_exempt(self):
        body = cart(country="DE", customer_type="business", vat_id="DE123456789")
        with fake_shipping(), fake_vies("valid", "DE"):
            q = svc.build_quote(body)
        self.assertEqual(q["vatTreatment"]["kind"], "eu-business-reverse-charge")
        self.assertEqual(q["vatCents"], 0)
        self.assertEqual(q["vatIdCheck"]["status"], "valid")

    def test_an_unreachable_vies_charges_vat(self):
        # Doubt resolves towards charging: a wrong exemption is our tax bill,
        # a wrong charge is a credit note.
        body = cart(country="DE", customer_type="business", vat_id="DE123456789")
        with fake_shipping(), fake_vies("unverified", "DE"):
            q = svc.build_quote(body)
        self.assertEqual(q["vatTreatment"]["rateBp"], svc.SI_STANDARD_VAT_BP)
        self.assertEqual(q["vatIdCheck"]["status"], "unverified")

    def test_a_valid_id_from_another_member_state_is_not_auto_exempt(self):
        body = cart(country="FR", customer_type="business", vat_id="DE123456789")
        with fake_shipping(), fake_vies("valid", "DE"):
            q = svc.build_quote(body)
        self.assertNotEqual(q["vatTreatment"]["kind"], "eu-business-reverse-charge")
        self.assertIn("delivery is to FR", q["vatIdCheck"]["detail"])

    def test_a_consumer_vat_id_changes_nothing(self):
        body = cart(country="DE", customer_type="consumer", vat_id="DE123456789")
        with fake_shipping(), fake_vies("valid", "DE"):
            q = svc.build_quote(body)
        # A consumer's VAT number buys nothing: the check is not even run, and
        # the answer says so in the one word the ERP accepts for it.
        self.assertEqual(q["vatIdCheck"]["status"], "not-provided")
        self.assertIsNone(q["vatIdCheck"]["number"])
        self.assertEqual(q["vatTreatment"]["kind"], "eu-consumer-origin")

    def test_a_decided_answer_is_cached_and_an_unverified_one_is_not(self):
        calls = []

        def counting(status):
            def _check(raw):
                calls.append(status)
                return {"status": status, "country": "DE", "number": "999",
                        "name": None, "address": None, "detail": status}
            return unittest.mock.patch.object(svc.vies, "check", _check)

        with counting("valid"):
            svc.vies_status("DE999")
            svc.vies_status("DE999")
        self.assertEqual(len(calls), 1, "a decided answer must be reused")

        calls.clear()
        with counting("unverified"):
            svc.vies_status("DE888")
            svc.vies_status("DE888")
        self.assertEqual(len(calls), 2, "an unverified answer must be retried")


    def test_a_vat_id_in_the_customer_block_still_counts(self):
        # The browser puts the VAT id with the customer's details; the quote
        # reads it from the top level. A business must not be charged VAT
        # because of which half of the body the field sat in.
        body = cart(country="DE", customer_type="business")
        body["requestId"] = "vat-id-carry-across-0001"
        body["customer"] = {**CUSTOMER, "vatId": "DE123456789"}
        with fake_shipping(), fake_vies("valid", "DE"):
            created = place(body)
        order = svc.get_order(created["reference"], created["accessToken"])
        self.assertEqual(order["vatCents"], 0)
        self.assertEqual(order["vatTreatment"]["kind"], "eu-business-reverse-charge")


    def test_an_order_records_its_carriage(self):
        # The lines are the goods; the total includes delivery. Without this,
        # a customer adding up the lines gets a different number from the one
        # he is asked to pay.
        body = cart(country="DE")
        body["requestId"] = "carriage-on-the-order-0001"
        body["customer"] = dict(CUSTOMER)
        with fake_shipping():
            created = place(body)
        order = svc.get_order(created["reference"], created["accessToken"])
        lines_gross = sum(l["gross_cents"] for l in order["lines"])
        self.assertEqual(order["shipping"]["netCents"], 1200)
        self.assertEqual(
            lines_gross + order["shipping"]["grossCents"],
            order["grossCents"],
            "lines plus carriage must equal the total",
        )


class OrderDocuments(unittest.TestCase):
    def _order(self, country="SI", customer_type="consumer", vat_id=None, ref="doc-0001"):
        body = cart(country=country, customer_type=customer_type, vat_id=vat_id)
        body["requestId"] = f"documents-{ref}"
        body["customer"] = {
            **CUSTOMER,
            "company": "Example GmbH",
            "vatId": vat_id,
            "address": {"line1": "Teststrasse 1", "postcode": "10115",
                        "city": "Berlin", "country": country},
        }
        with fake_shipping(), fake_vies("valid", country):
            created = place(body)
        return svc.get_order(created["reference"], created["accessToken"])

    def test_the_proforma_says_it_is_not_an_invoice(self):
        # It is a request for payment. The invoice comes from the ERP, which
        # owns the numbering sequence and the VAT reporting.
        page = svc.documents.proforma_html(self._order(ref="0001"), "en")
        self.assertIn("not a tax invoice", page)
        self.assertIn("Proforma invoice", page)

    def test_it_adds_up_to_what_was_ordered(self):
        order = self._order(ref="0002")
        page = svc.documents.proforma_html(order, "en")
        self.assertIn(svc.documents._eur(order["grossCents"]), page)
        self.assertIn(order["reference"], page)

    def test_an_intra_eu_business_sale_cites_article_138_not_196(self):
        # Article 196 is the reverse charge for SERVICES. We ship goods, and
        # the wrong citation on an exempt invoice is the auditor's first find.
        note = svc.documents.exemption_note("eu-business-reverse-charge", "en")
        self.assertIn("138(1)", note)
        self.assertNotIn("196", note)
        self.assertIn("46. člena ZDDV-1", note)

    def test_an_export_cites_article_146(self):
        note = svc.documents.exemption_note("export", "en")
        self.assertIn("146", note)
        self.assertIn("52. člena ZDDV-1", note)

    def test_a_domestic_sale_carries_no_exemption_clause(self):
        self.assertEqual(svc.documents.exemption_note("domestic", "en"), "")

    def test_it_never_invents_bank_details(self):
        # A proforma with a guessed IBAN sends a customer's money to a stranger.
        order = self._order(ref="0003")
        with unittest.mock.patch.dict(svc.documents.BANK, {"iban": ""}):
            page = svc.documents.proforma_html(order, "en")
        self.assertNotIn("IBAN", page)
        self.assertIn("Payment details will be sent", page)

        with unittest.mock.patch.dict(svc.documents.BANK, {"iban": "SI56123456789012345"}):
            page = svc.documents.proforma_html(order, "en")
        self.assertIn("SI56123456789012345", page)
        self.assertIn(order["reference"], page)

    def test_the_chinese_document_names_the_product_in_chinese(self):
        # The order line keeps the title it was sold under, which is English.
        # The document is for the customer, so it uses the catalogue's own
        # Chinese name instead.
        order = self._order(ref="0008")
        page = svc.documents.proforma_html(order, "zh", svc.catalogue_title)
        self.assertIn("紧凑型高扭矩电机", page)
        english = svc.documents.proforma_html(order, "en", svc.catalogue_title)
        self.assertIn("Compact High-Torque Motor", english)

    def test_a_document_prints_the_country_name_not_its_code(self):
        order = self._order(country="DE", ref="0007")
        page = svc.documents.proforma_html(order, "en")
        self.assertIn("Germany", page)
        zh = svc.documents.proforma_html(order, "zh")
        self.assertIn("德国", zh)

    def test_an_unknown_country_code_falls_back_to_the_code(self):
        self.assertEqual(svc.documents.country_name("ZZ", "en"), "ZZ")

    def test_the_chinese_proforma_is_chinese(self):
        page = svc.documents.proforma_html(self._order(ref="0004"), "zh")
        self.assertIn("形式发票", page)
        self.assertIn('lang="zh-CN"', page)

    def test_a_buyer_name_cannot_inject_markup(self):
        order = self._order(ref="0005")
        order["customer"]["company"] = '<script>alert(1)</script>'
        page = svc.documents.proforma_html(order, "en")
        self.assertNotIn("<script>", page)
        self.assertIn("&lt;script&gt;", page)

    def test_the_confirmation_links_to_the_order_and_the_proforma(self):
        order = self._order(ref="0006")
        subject, text, html_body = svc.documents.confirmation_email(order, "en", "tok123")
        self.assertIn(order["reference"], subject)
        self.assertIn("/order/?ref=", text)
        self.assertIn("/proforma?token=tok123", text)
        self.assertIn(order["reference"], html_body)


class MailIsOffUntilSwitchedOn(unittest.TestCase):
    def test_it_does_not_send_by_default(self):
        self.assertFalse(svc.mailer.configured())
        self.assertIn("off", svc.mailer.describe())

    def test_sending_with_mail_off_raises_rather_than_pretending(self):
        with self.assertRaises(svc.mailer.MailError):
            svc.mailer.send("someone@example.com", "s", "t")

    def test_a_confirmation_with_mail_off_is_logged_not_retried(self):
        # Queueing a year of confirmations to fire the day SMTP is configured
        # would be worse than not sending them.
        error = svc.send_confirmation(
            {"reference": "EM-000000-XXXXXX", "token": "t", "email": "a@b.com",
             "locale": "en"}
        )
        self.assertIsNone(error)


class MailConnection(unittest.TestCase):
    def test_mail_goes_over_tls_with_the_usual_settings(self):
        with unittest.mock.patch.multiple(svc.mailer, ENABLED=True, MAIL_FROM="shop@example.com", SMTP_NOAUTH=True), \
                unittest.mock.patch.object(svc.mailer.smtplib, "SMTP") as connect:
            smtp = connect.return_value.__enter__.return_value
            svc.mailer.send("buyer@example.com", "s", "t")
        context = smtp.starttls.call_args.kwargs["context"]
        self.assertEqual((context.verify_mode, context.check_hostname), (ssl.CERT_REQUIRED, True))
        self.assertEqual(smtp.send_message.call_count, 1)


class WithdrawalFromTheContract(unittest.TestCase):
    """
    ZVPot-1 arts. 134-143 and 138.a. These are not preferences: a shop that
    gets them wrong is one the market inspectorate fines, and a consumer who
    cannot withdraw keeps a right for a year instead of fourteen days.
    """

    def _order(self, ref, customer_type="consumer", email="buyer@example.com",
               locale="en"):
        body = cart(country="SI", customer_type=customer_type)
        body["requestId"] = f"withdrawal-{ref}"
        body["customer"] = {**CUSTOMER, "email": email, "name": "Test Buyer",
                            "locale": locale,
                            "address": {"line1": "Kotnikova ulica 34", "postcode": "1000",
                                        "city": "Ljubljana", "country": "SI"}}
        with fake_shipping():
            return place(body)

    def test_a_consumer_withdraws_with_the_link_from_their_confirmation(self):
        created = self._order("0001")
        out = svc.record_withdrawal({
            "reference": created["reference"], "token": created["accessToken"],
            "name": "Test Buyer", "email": "buyer@example.com", "confirm": True,
        })
        self.assertTrue(out["statutory"])
        self.assertFalse(out["replay"])
        order = svc.get_order(created["reference"], created["accessToken"])
        self.assertEqual(order["status"], "withdrawn")
        self.assertEqual(order["withdrawal"]["statement"], out["statement"])

    def test_the_email_alone_is_enough_without_the_token(self):
        # The function has to be reachable by someone who deleted the mail but
        # knows their own order number — art. 138.a wants it easy, not gated.
        created = self._order("0002")
        out = svc.record_withdrawal({
            "reference": created["reference"].lower(),
            "name": "Test Buyer", "email": "BUYER@example.com", "confirm": True,
        })
        self.assertEqual(out["reference"], created["reference"])
        # It is recorded with its date and answered; our staff end the order.
        order = svc.get_order(created["reference"], created["accessToken"])
        self.assertEqual(order["withdrawal"]["submittedAt"], out["submittedAt"])
        self.assertEqual(order["status"], "awaiting_payment")
        with svc.connect() as conn:
            queued = {r["kind"]: json.loads(r["payload"]) for r in conn.execute(
                "SELECT o.kind, o.payload FROM outbox o JOIN orders r ON r.id = o.order_id"
                " WHERE r.reference = ? AND o.kind LIKE '%withdraw%'", (created["reference"],))}
        self.assertEqual(set(queued), {"order.withdrawn", "withdrawal.receipt"})
        self.assertFalse(queued["order.withdrawn"]["byOrderLink"])

    def test_a_passer_by_with_the_reference_cannot_cancel_the_order(self):
        created = self._order("0003")
        with self.assertRaises(svc.Invalid):
            svc.record_withdrawal({
                "reference": created["reference"], "name": "Someone Else",
                "email": "stranger@example.com", "confirm": True,
            })
        order = svc.get_order(created["reference"], created["accessToken"])
        self.assertEqual(order["status"], "awaiting_payment")
        self.assertIsNone(order["withdrawal"])

    def test_nothing_is_withdrawn_without_the_second_confirming_step(self):
        # Art. 138.a(3): submit, then confirm. One click is not a withdrawal.
        created = self._order("0004")
        with self.assertRaises(svc.Invalid):
            svc.record_withdrawal({
                "reference": created["reference"], "token": created["accessToken"],
                "name": "Test Buyer", "email": "buyer@example.com",
            })
        self.assertIsNone(
            svc.get_order(created["reference"], created["accessToken"])["withdrawal"]
        )

    def test_withdrawing_twice_returns_the_first_one_unchanged(self):
        # The timestamp is the consumer's proof they were in time. A second
        # click must not move it later.
        created = self._order("0005")
        body = {"reference": created["reference"], "token": created["accessToken"],
                "name": "Test Buyer", "email": "buyer@example.com", "confirm": True}
        first = svc.record_withdrawal(body)
        second = svc.record_withdrawal(dict(body))
        self.assertTrue(second["replay"])
        self.assertEqual(first["submittedAt"], second["submittedAt"])
        self.assertEqual(first["statement"], second["statement"])

    def test_the_statement_names_the_goods_and_the_order(self):
        created = self._order("0006")
        out = svc.record_withdrawal({
            "reference": created["reference"], "token": created["accessToken"],
            "name": "Test Buyer", "email": "buyer@example.com", "confirm": True,
            "note": "motor not needed after all",
        })
        self.assertIn("CIANO14 40_12", out["statement"])
        self.assertIn(created["reference"], out["statement"])
        self.assertIn("withdraw", out["statement"])
        self.assertIn("motor not needed after all", out["statement"])

    def test_a_chinese_buyer_gets_their_declaration_in_chinese(self):
        # Reading their own notice back to them in a language they did not
        # buy in acknowledges nothing.
        created = self._order("0014", locale="zh")
        out = svc.record_withdrawal({
            "reference": created["reference"], "token": created["accessToken"],
            "name": "测试买家", "email": "buyer@example.com", "confirm": True,
        })
        self.assertIn("本人特此通知", out["statement"])
        # And the motor is named in Chinese too, not half-translated.
        self.assertIn("紧凑型高扭矩电机", out["statement"])
        self.assertIn(created["reference"], out["statement"])
        self.assertNotIn("I hereby", out["statement"])

    def test_a_business_order_is_recorded_but_not_called_statutory(self):
        # ZVPot protects consumers. Telling a company it has a 14-day right it
        # does not have would be as wrong as denying a consumer theirs.
        created = self._order("0007", customer_type="business")
        out = svc.record_withdrawal({
            "reference": created["reference"], "token": created["accessToken"],
            "name": "Test Buyer", "email": "buyer@example.com", "confirm": True,
        })
        self.assertFalse(out["statutory"])

    def test_it_queues_both_the_erp_event_and_the_receipt(self):
        created = self._order("0008")
        svc.record_withdrawal({
            "reference": created["reference"], "token": created["accessToken"],
            "name": "Test Buyer", "email": "buyer@example.com", "confirm": True,
        })
        with svc.connect() as conn:
            order_id = conn.execute(
                "SELECT id FROM orders WHERE reference = ?", (created["reference"],)
            ).fetchone()["id"]
            kinds = sorted(r["kind"] for r in conn.execute(
                "SELECT kind FROM outbox WHERE order_id = ?", (order_id,)
            ).fetchall())
        self.assertEqual(
            kinds,
            ["order.confirmation", "order.created", "order.withdrawn",
             "withdrawal.receipt"],
        )

    def test_the_erp_is_not_sent_the_customers_access_token(self):
        # That token is the customer's key to their own order. The ERP keeps
        # records for years and has no use for it.
        created = self._order("0013")
        svc.record_withdrawal({
            "reference": created["reference"], "token": created["accessToken"],
            "name": "Test Buyer", "email": "buyer@example.com", "confirm": True,
        })
        with svc.connect() as conn:
            rows = conn.execute(
                "SELECT kind, payload FROM outbox o JOIN orders r ON r.id = o.order_id"
                " WHERE r.reference = ? AND o.kind LIKE '%withdraw%'",
                (created["reference"],),
            ).fetchall()
        by_kind = {r["kind"]: json.loads(r["payload"]) for r in rows}
        self.assertNotIn("token", by_kind["order.withdrawn"])
        self.assertIn("token", by_kind["withdrawal.receipt"])

    def test_the_receipt_repeats_the_notice_and_when_it_arrived(self):
        created = self._order("0009")
        out = svc.record_withdrawal({
            "reference": created["reference"], "token": created["accessToken"],
            "name": "Test Buyer", "email": "buyer@example.com", "confirm": True,
        })
        order = svc.get_order(created["reference"], created["accessToken"])
        subject, text, html_body = svc.documents.withdrawal_receipt(order, out, "en")
        self.assertIn(created["reference"], subject)
        for body in (text, html_body):
            self.assertIn(out["statement"].split(".")[0], body)
            self.assertIn(out["submittedAt"][:10], body)
            self.assertIn("UTC", body)

    def test_the_receipt_tells_a_business_what_it_actually_gets(self):
        created = self._order("0010", customer_type="business")
        out = svc.record_withdrawal({
            "reference": created["reference"], "token": created["accessToken"],
            "name": "Test Buyer", "email": "buyer@example.com", "confirm": True,
        })
        order = svc.get_order(created["reference"], created["accessToken"])
        _, text, _ = svc.documents.withdrawal_receipt(order, out, "en")
        self.assertIn("request to cancel", text)
        # No promise of a 14-day refund it is not entitled to.
        self.assertNotIn("we refund within 14 days", text.lower())

    def test_the_chinese_receipt_is_chinese(self):
        created = self._order("0011")
        out = svc.record_withdrawal({
            "reference": created["reference"], "token": created["accessToken"],
            "name": "Test Buyer", "email": "buyer@example.com", "confirm": True,
        })
        order = svc.get_order(created["reference"], created["accessToken"])
        subject, text, _ = svc.documents.withdrawal_receipt(order, out, "zh")
        self.assertIn("撤约", subject)
        self.assertIn("收到时间", text)

    def test_an_unknown_reference_and_a_wrong_address_get_the_same_answer(self):
        created = self._order("0061")
        said = []
        for reference, token in ((created["reference"], ""), ("EM-000000-NOPE", ""),
                                 (created["reference"], "wr\u00f6ng"), (created["reference"], "\ud800")):
            with self.assertRaises(svc.Invalid) as refused:
                svc.record_withdrawal({
                    "reference": reference, "token": token, "name": "X",
                    "email": "x@example.com", "confirm": True,
                })
            said.append(str(refused.exception))
        self.assertEqual(len(set(said)), 1)
        self.assertIsNone(svc.get_order(created["reference"], "wr\u00f6ng"))

    def test_the_buyer_hears_of_a_withdrawal_sent_from_another_address(self):
        created = self._order("0062")
        svc.record_withdrawal({
            "reference": created["reference"], "token": created["accessToken"],
            "name": "A Colleague", "email": "colleague@example.com", "confirm": True,
        })
        with svc.connect() as conn:
            told = [json.loads(r["payload"])["email"] for r in conn.execute(
                "SELECT o.payload FROM outbox o JOIN orders r ON r.id = o.order_id"
                " WHERE r.reference = ? AND o.kind = 'withdrawal.receipt' ORDER BY o.id",
                (created["reference"],))]
        self.assertEqual(told, ["colleague@example.com", "buyer@example.com"])

    def _sent(self, reference, kind="order.withdrawn"):
        with svc.connect() as conn:
            return [json.loads(r["payload"]) for r in conn.execute(
                "SELECT o.payload FROM outbox o JOIN orders r ON r.id = o.order_id"
                " WHERE r.reference = ? AND o.kind = ? ORDER BY o.id", (reference, kind))]

    def _hours_pass(self, reference, hours=2):
        with svc.connect() as conn:
            for row in conn.execute(
                    "SELECT w.id, w.submitted_at FROM withdrawals w JOIN orders r"
                    " ON r.id = w.order_id WHERE r.reference = ?", (reference,)).fetchall():
                then = svc.datetime.fromisoformat(row["submitted_at"]) - svc.timedelta(hours=hours)
                conn.execute("UPDATE withdrawals SET submitted_at = ? WHERE id = ?",
                             (then.isoformat(timespec="seconds"), row["id"]))

    def test_the_buyers_own_declaration_counts_after_somebody_elses(self):
        created = self._order("0070")
        ref, token = created["reference"], created["accessToken"]
        first = svc.record_withdrawal({
            "reference": ref, "name": "Somebody", "email": "buyer@example.com",
            "note": "from somebody", "confirm": True})
        order = svc.get_order(ref, token)
        self.assertFalse(order["withdrawal"]["byOrderLink"])
        self.assertTrue(order["status"] == "awaiting_payment")
        body = {"reference": ref, "token": token, "name": "Test Buyer",
                "email": "buyer@example.com", "confirm": True}
        own = svc.record_withdrawal(body)
        self.assertFalse(own["replay"])
        self.assertNotEqual(own["statement"], first["statement"])
        self.assertNotIn("somebody", own["statement"].lower())
        order = svc.get_order(ref, token)
        self.assertEqual(order["status"], "withdrawn")
        self.assertTrue(order["withdrawal"]["byOrderLink"])
        self.assertEqual(order["withdrawal"]["statement"], own["statement"])
        self.assertEqual([(e["name"], e["byOrderLink"]) for e in self._sent(ref)],
                         [("Somebody", False), ("Test Buyer", True)])
        self.assertEqual([e["statement"] for e in self._sent(ref, "withdrawal.receipt")],
                         [first["statement"], own["statement"]])
        # Sent again it stays one, on our side and for the ERP.
        self.assertTrue(svc.record_withdrawal(dict(body))["replay"])
        self.assertEqual(len(self._sent(ref)), 2)
        self.assertEqual(len(self._sent(ref, "withdrawal.receipt")), 2)

    def test_without_the_link_a_later_one_reaches_the_erp_which_may_have_declined_the_first(self):
        created = self._order("0071")
        ref = created["reference"]
        body = {"reference": ref, "name": "Test Buyer", "email": "buyer@example.com",
                "confirm": True}
        first = svc.record_withdrawal(body)
        self.assertTrue(svc.record_withdrawal(dict(body))["replay"])     # a second click
        self.assertEqual(len(self._sent(ref)), 1)
        self._hours_pass(ref)
        later = svc.record_withdrawal(dict(body))
        self.assertFalse(later["replay"])
        self.assertGreater(later["submittedAt"], self._stored(ref)[0])
        self.assertEqual([e["submittedAt"] for e in self._sent(ref)],
                         [first["submittedAt"], later["submittedAt"]])
        # Still nothing that ends the order: that is for our staff.
        self.assertEqual(svc.get_order(ref, created["accessToken"])["status"], "awaiting_payment")

    def _stored(self, reference):
        with svc.connect() as conn:
            return [r["submitted_at"] for r in conn.execute(
                "SELECT w.submitted_at FROM withdrawals w JOIN orders r ON r.id = w.order_id"
                " WHERE r.reference = ? ORDER BY w.id", (reference,))]

    def test_nobody_is_shown_what_another_person_wrote(self):
        created = self._order("0072")
        ref = created["reference"]
        svc.record_withdrawal({"reference": ref, "token": created["accessToken"],
                               "name": "Test Buyer", "email": "buyer@example.com",
                               "note": "private words", "confirm": True})
        out = svc.record_withdrawal({"reference": ref, "name": "Somebody",
                                     "email": "buyer@example.com", "confirm": True})
        self.assertNotIn("private words", json.dumps(out))
        # And the page keeps showing the buyer's own.
        shown = svc.get_order(ref, created["accessToken"])["withdrawal"]
        self.assertIn("private words", shown["statement"])

    def test_with_the_link_there_is_an_end_to_it_too(self):
        created = self._order("0076")
        ref = created["reference"]
        body = {"reference": ref, "token": created["accessToken"], "name": "Test Buyer",
                "email": "buyer@example.com", "confirm": True}
        for n in range(svc.WITHDRAWALS_WITH_LINK):
            self.assertFalse(svc.record_withdrawal({**body, "note": f"{n}"})["replay"])
        with self.assertRaises(svc.Invalid) as refused:
            svc.record_withdrawal({**body, "email": "somebody@example.org", "note": "one more"})
        self.assertIn("sales@emotres.com", str(refused.exception))
        with svc.connect() as conn:
            receipts = conn.execute(
                "SELECT COUNT(*) FROM outbox o JOIN orders r ON r.id = o.order_id"
                " WHERE r.reference = ? AND o.kind = 'withdrawal.receipt'", (ref,)).fetchone()[0]
        self.assertEqual(receipts, svc.WITHDRAWALS_WITH_LINK)
        self.assertTrue(svc.record_withdrawal({**body, "note": "9"})["replay"])     # the first answer again

    def test_an_address_longer_than_an_address_is_refused_at_once(self):
        long = "a@" + "." * 60000 + "@"
        started = time.process_time()
        with self.assertRaises(svc.Invalid) as refused:
            svc.record_withdrawal({"reference": "EM-261226-ABCDEF", "name": "Test Buyer", "email": long, "confirm": True})
        self.assertIn("valid email", str(refused.exception))
        self.assertLess(time.process_time() - started, 1.0)
        for text, good in (("buyer@example.com", True), ("a@b.co", True), ("a" * 242 + "@example.com", True),
                           ("a" * 243 + "@example.com", False), ("buyer@example", False), ("", False)):
            self.assertEqual(svc.is_email(text), good, text[-20:])

    def test_the_name_of_a_declaration_is_a_name(self):
        created = self._order("0077")
        out = svc.record_withdrawal({
            "reference": created["reference"], "token": created["accessToken"],
            "name": "Test " + "x" * 5000, "email": "buyer@example.com", "confirm": True})
        self.assertLess(len(out["statement"]), 1500)

    def test_without_the_link_the_end_comes_sooner(self):
        created = self._order("0073")
        ref = created["reference"]
        body = {"reference": ref, "name": "Test Buyer", "email": "buyer@example.com",
                "confirm": True}
        for n in range(svc.WITHDRAWALS_WITHOUT_LINK):
            self.assertFalse(svc.record_withdrawal({**body, "note": f"{n}"})["replay"])
        with self.assertRaises(svc.Invalid) as refused:
            svc.record_withdrawal({**body, "note": "one more"})
        self.assertIn("sales@emotres.com", str(refused.exception))
        self.assertEqual(len(self._sent(ref)), svc.WITHDRAWALS_WITHOUT_LINK)
        svc.record_withdrawal({**body, "token": created["accessToken"]})
        self.assertEqual(svc.get_order(ref, created["accessToken"])["status"], "withdrawn")

    def test_two_clicks_at_the_same_moment_are_one_declaration(self):
        created = self._order("0074")
        body = {"reference": created["reference"], "token": created["accessToken"],
                "name": "Test Buyer", "email": "buyer@example.com", "confirm": True}
        with ThreadPoolExecutor(4) as pool:
            answers = list(pool.map(lambda _: svc.record_withdrawal(dict(body)), range(4)))
        self.assertEqual([a["replay"] for a in answers].count(False), 1)
        self.assertEqual(len(self._sent(created["reference"])), 1)

    def test_a_database_with_one_withdrawal_per_order_is_brought_forward(self):
        created = self._order("0075")
        svc.record_withdrawal({"reference": created["reference"], "token": created["accessToken"],
                               "name": "Test Buyer", "email": "buyer@example.com",
                               "confirm": True})
        with svc.connect() as conn:
            before = conn.execute("SELECT * FROM withdrawals ORDER BY id").fetchall()
            conn.executescript("""
                CREATE TABLE w0 (id INTEGER PRIMARY KEY AUTOINCREMENT,
                    order_id INTEGER NOT NULL REFERENCES orders(id),
                    name TEXT NOT NULL, email TEXT NOT NULL, note TEXT,
                    statement TEXT NOT NULL, statutory INTEGER NOT NULL,
                    submitted_at TEXT NOT NULL);
                INSERT INTO w0 SELECT id, order_id, name, email, note, statement, statutory,
                    submitted_at FROM withdrawals;
                DROP TABLE withdrawals; ALTER TABLE w0 RENAME TO withdrawals;""")
        svc.init_db()
        svc.init_db()   # and a second start changes nothing
        with svc.connect() as conn:
            after = conn.execute("SELECT * FROM withdrawals ORDER BY id").fetchall()
        self.assertEqual([tuple(r)[:8] for r in after], [tuple(r)[:8] for r in before])
        self.assertTrue(all(r["by_order_link"] == 1 for r in after))

    def test_a_withdrawal_needs_a_name_and_a_real_email(self):
        # Art. 138.a(2): name, the contract, and where to send the receipt.
        created = self._order("0012")
        for bad in ({"name": ""}, {"email": "not-an-email"}):
            with self.assertRaises(svc.Invalid):
                svc.record_withdrawal({
                    "reference": created["reference"], "token": created["accessToken"],
                    "name": "Test Buyer", "email": "buyer@example.com",
                    "confirm": True, **bad,
                })


class ViesParsing(unittest.TestCase):
    def test_it_splits_and_cleans_a_vat_id(self):
        self.assertEqual(svc.vies.split_vat_id(" si 1234 5678 "), ("SI", "12345678"))

    def test_greece_files_under_el(self):
        self.assertEqual(svc.vies.split_vat_id("EL123456789"), ("GR", "123456789"))

    def test_a_non_eu_prefix_is_not_a_vat_id(self):
        for bad in ("GB123456789", "US12345", "X1", "", "1234567"):
            self.assertIsNone(svc.vies.split_vat_id(bad), bad)


class WhatIsNotInStockCannotBeBought(unittest.TestCase):
    """Owner, 2026-12-22. And the buyer is bound to the total they saw."""

    def setUp(self):
        with svc.connect() as conn:
            self.held = svc.promised("CIANO14 40_12", conn)
        svc._stock_cache.clear()

    tearDown = lambda self: svc._stock_cache.clear()  # noqa: E731

    def shelf(self, free):
        """`free` pieces on top of what the other tests' orders already hold."""
        value = None if free is None else float(self.held + free)
        return unittest.mock.patch.object(svc, "erp_on_hand_strict", return_value=value)

    def order(self, quantity=1, **extra):
        with unittest.mock.patch.object(svc.eurosender, "quote", return_value=[SHIPPING_OPTION]):
            return place({
                "requestId": f"stock-{svc.uuid.uuid4().hex}",
                "destinationCountry": "SI",
                "lines": [{"sku": "CIANO14 40_12", "quantity": quantity}],
                "customer": dict(CUSTOMER), **extra,
            })

    def quote(self, quantity=1):
        with unittest.mock.patch.object(svc.eurosender, "quote", return_value=[SHIPPING_OPTION]):
            return svc.build_quote({
                "destinationCountry": "SI",
                "lines": [{"sku": "CIANO14 40_12", "quantity": quantity}]})

    def test_the_last_motor_is_sold_once(self):
        with self.shelf(1):
            self.order()
            self.assertEqual(self.quote()["blockers"], ["out-of-stock"])
            with self.assertRaisesRegex(svc.Invalid, "out-of-stock"):
                self.order()

    def test_more_than_there_is_cannot_be_ordered_even_in_two_lines(self):
        with self.shelf(3):
            self.assertTrue(self.quote(3)["payable"])
            self.assertEqual(self.quote(4)["outOfStock"], ["CIANO14 40_12"])
            with self.assertRaises(svc.Invalid):
                self.order(lines=[{"sku": "CIANO14 40_12", "quantity": 2}] * 2)

    def test_an_unknown_shelf_is_not_stock(self):
        with self.shelf(None):
            self.assertIn("out-of-stock", self.quote()["blockers"])

    def test_a_withdrawn_order_gives_its_motor_back(self):
        with self.shelf(1):
            made = self.order()
            svc.record_withdrawal({
                "reference": made["reference"], "token": made["accessToken"],
                "name": "Buyer", "email": "buyer@example.com", "confirm": True})
            self.assertTrue(self.quote()["payable"])

    def test_slovenian_vat_stops_at_the_eu_wide_limit(self):
        def quote(country, quantity=1, **extra):
            with unittest.mock.patch.object(svc.eurosender, "quote", return_value=[SHIPPING_OPTION]):
                return svc.build_quote({"destinationCountry": country, **extra,
                                        "lines": [{"sku": "CIANO14 40_12", "quantity": quantity}]})
        net = quote("DE")["netCents"]
        with svc.connect() as conn:
            own = svc.eu_consumer_sales_cents(conn)
        room = svc.EU_CONSUMER_LIMIT_CENTS - own
        with unittest.mock.patch.object(svc, "EU_CONSUMER_ELSEWHERE_CENTS", room - net):
            self.assertTrue(quote("DE")["payable"])          # exactly 10,000 is within
        with unittest.mock.patch.object(svc, "EU_CONSUMER_ELSEWHERE_CENTS", room - net + 1):
            self.assertEqual(quote("DE")["blockers"], ["manual-review"])
            self.assertEqual(quote("FR")["blockers"], ["manual-review"])  # one limit, not one each
            self.assertTrue(quote("SI")["payable"])          # Slovenia does not count

    def test_two_buyers_at_once_get_one_motor(self):
        results = []

        def buy():
            try:
                results.append(self.order()["reference"])
            except svc.Invalid:
                results.append(None)

        with self.shelf(1), unittest.mock.patch.object(
            svc.eurosender, "quote", return_value=[SHIPPING_OPTION]
        ):
            threads = [svc.threading.Thread(target=buy) for _ in range(6)]
            [t.start() for t in threads]
            [t.join() for t in threads]
        self.assertEqual(sum(r is not None for r in results), 1, results)

    def test_only_the_total_the_buyer_saw_is_ordered(self):
        with self.shelf(5):
            total = self.quote()["grossCents"]
            with self.assertRaises(svc.PriceChanged) as caught:
                self.order(agreedGrossCents=total - 1)
            self.assertEqual(caught.exception.quote["grossCents"], total)
            self.assertIn("reference", self.order(agreedGrossCents=total))

    def test_a_business_request_does_not_end_the_contract(self):
        with self.shelf(1):
            with fake_vies("valid", "SI", "22399933"):
                made = self.order(customerType="business", vatId="SI22399933")
            with svc.connect() as conn:     # as if our confirmation had been mailed
                conn.execute("UPDATE orders SET confirmed_at = created_at WHERE reference = ?",
                             (made["reference"],))
            answer = svc.record_withdrawal({
                "reference": made["reference"], "token": made["accessToken"],
                "name": "Buyer", "email": "buyer@example.com", "confirm": True})
            order = svc.get_order(made["reference"], made["accessToken"])
            self.assertFalse(answer["statutory"])
            self.assertEqual(order["status"], "awaiting_payment")
            self.assertFalse(self.quote()["payable"])  # the motor stays reserved
        subject, text, _ = svc.documents.withdrawal_receipt(order, answer)
        self.assertIn("Request to cancel", subject)
        self.assertIn("does not end the contract", text)
        self.assertNotIn("Nothing further is required", text)


class CompaniesOnly(unittest.TestCase):
    """Owner, 2026-12-22: the shop sells to companies, and a person confirms an
    order that has something to check first."""

    def setUp(self):
        for patcher in (
            unittest.mock.patch.object(svc, "SELL_TO_CONSUMERS", False),
            unittest.mock.patch.object(svc.eurosender, "quote", return_value=[SHIPPING_OPTION]),
        ):
            patcher.start()
            self.addCleanup(patcher.stop)

    def body(self, country="DE", purpose="resale", **customer):
        return {
            "requestId": f"co-{svc.uuid.uuid4().hex}", "destinationCountry": country,
            "customerType": "business", "purpose": purpose, "businessDeclaration": True,
            "termsVersion": svc.TERMS_VERSION,
            "vatId": "" if country == "US" else f"{country}123456789",
            "lines": [{"sku": "CIANO14 40_12", "quantity": 1}],
            "customer": {**CUSTOMER, "company": "Example GmbH", "application": "survey drone",
                         "registrationNumber": "HRB 1",
                         "address": {**HOME, "country": country}, **customer},
        }

    def ask(self, body, status="valid"):
        with fake_vies(status, body["destinationCountry"]):
            return svc.build_quote(body)

    def buy(self, body, **changes):
        body = {**body, "agreedGrossCents": self.ask(body)["grossCents"], **changes}
        with fake_vies("valid", body["destinationCountry"]):
            made = svc.create_order(body)
        return made, svc.get_order(made["reference"], made["accessToken"])

    def events(self, reference):
        with svc.connect() as conn:
            return [r["kind"] for r in conn.execute(
                "SELECT kind FROM outbox JOIN orders o ON o.id = order_id"
                " WHERE reference = ? ORDER BY outbox.id", (reference,))]

    def key(self, reference):
        with svc.connect() as conn:
            return conn.execute("SELECT staff_key FROM orders WHERE reference = ?",
                                (reference,)).fetchone()[0]

    def test_a_private_person_cannot_order(self):
        body = {**self.body("SI"), "customerType": "consumer"}
        self.assertEqual(self.ask(body)["blockers"], ["companies-only"])
        with self.assertRaisesRegex(svc.Invalid, "companies-only"):
            svc.create_order(body)
        body.pop("customerType")     # saying nothing is not being a company
        self.assertIn("companies-only", self.ask(body)["blockers"])

    def test_in_the_eu_only_a_vies_valid_number_proves_a_company(self):
        for status, blocker in (("invalid", "vat-id-invalid"), ("unverified", "vat-id-unverified")):
            self.assertEqual(self.ask(self.body(), status)["blockers"], [blocker])
        self.assertEqual(self.ask({**self.body(), "vatId": ""})["blockers"], ["vat-id-required"])
        with fake_vies("valid", "AT"):
            self.assertEqual(svc.build_quote(self.body("DE"))["blockers"], ["manual-review"])
        self.assertTrue(self.ask(self.body())["payable"])
        self.assertTrue(self.ask(self.body("SI"))["payable"])

    def test_a_reseller_in_the_eu_orders_without_waiting(self):
        made, order = self.buy(self.body())
        self.assertEqual((order["status"], order["vatCents"]), ("awaiting_payment", 0))
        self.assertEqual(self.events(made["reference"]), ["order.created", "order.confirmation"])
        self.assertIsNone(svc.staff_order(made["reference"], ""))

    def test_the_papers_carry_the_vat_number_that_was_checked(self):
        """The number VIES was asked about is the reason for the 0 %. It must be
        the one printed on the proforma and handed to the ERP."""
        for own in ({"vatId": "DE999999999"}, {}):
            made, order = self.buy(self.body(**own))
            self.assertEqual(order["customer"]["vatId"], "DE123456789")
            self.assertIn("DE123456789", svc.documents.proforma_html(order))

    def test_who_has_to_wait(self):
        for country, purpose, reasons in (
            ("SI", "integration", []), ("DE", "integration", ["packaging"]),
            ("DE", "own-use", ["packaging"]), ("US", "resale", ["export"]),
        ):
            quote = self.ask(self.body(country, purpose))
            self.assertEqual((quote["needsConfirmation"], quote["payable"]), (reasons, True),
                             (country, purpose))
        with unittest.mock.patch.object(svc, "PACKAGING_COUNTRIES", {"SI", "DE"}):
            self.assertEqual(self.ask(self.body("DE", "own-use"))["needsConfirmation"], [])

    def test_a_held_order_reaches_nobody_until_sales_confirms_it(self):
        made, order = self.buy(self.body(purpose="integration"))
        ref = made["reference"]
        self.assertEqual(order["status"], "awaiting_confirmation")
        self.assertFalse(order["payment"]["canPayByCard"])
        self.assertEqual(self.events(ref), ["request.received", "request.staff"])
        with svc.connect() as conn:
            self.assertGreaterEqual(svc.promised("CIANO14 40_12", conn), 1)

        for wrong in ("", "wrong", made["accessToken"], "é"):
            self.assertIsNone(svc.decide_order(ref, wrong, True))
        key = self.key(ref)
        self.assertEqual(svc.decide_order(ref, key, True), "awaiting_payment")
        # A second click, or the other button, changes nothing.
        self.assertEqual(svc.decide_order(ref, key, False), "awaiting_payment")
        self.assertEqual(self.events(ref)[2:], ["order.created", "order.confirmation"])
        order = svc.get_order(ref, made["accessToken"])
        with svc.connect() as conn:
            sent = json.loads(conn.execute(
                "SELECT payload FROM outbox WHERE event_key LIKE '%order.created'"
                " ORDER BY id DESC LIMIT 1").fetchone()[0])
        self.assertEqual((sent["reference"], sent["customer"]["purpose"]), (ref, "integration"))
        self.assertNotIn(key, json.dumps([sent, order]))

    def test_a_declined_order_ends_and_frees_the_motor(self):
        made, _ = self.buy(self.body("US"))
        with svc.connect() as conn:
            before = svc.promised("CIANO14 40_12", conn)
        self.assertEqual(
            svc.decide_order(made["reference"], self.key(made["reference"]), False, "no"),
            "cancelled")
        with svc.connect() as conn:
            self.assertEqual(svc.promised("CIANO14 40_12", conn), before - 1)
        self.assertEqual(self.events(made["reference"])[2:], ["request.declined"])

    def test_the_confirmation_carries_the_terms_that_were_accepted(self):
        for locale, words in (("en", "Terms & Conditions for companies"),
                              ("sl", "Splošni pogoji za podjetja"), ("zh", "企业客户条款与条件")):
            made, order = self.buy(self.body("SI", locale=locale))
            self.assertEqual(order["termsVersion"], svc.TERMS_VERSION)
            with unittest.mock.patch.object(svc.mailer, "configured", return_value=True), \
                    unittest.mock.patch.object(svc.mailer, "send") as send:
                svc.send_confirmation({"reference": made["reference"], "locale": locale,
                                       "token": made["accessToken"], "email": "a@b.c"})
            _, _, text, html_body = send.call_args.args
            self.assertIn(words, text)
            self.assertIn("CISG", html_body)
            self.assertNotIn("**", text + html_body)
            self.assertNotIn("{", text)

    def test_an_order_is_an_offer_until_the_confirmation_is_mailed(self):
        """Terms, section 5: no payment, no deadline and no contract before that."""
        def row(ref):
            with svc.connect() as conn:
                return conn.execute("SELECT * FROM orders WHERE reference = ?", (ref,)).fetchone()

        made, order = self.buy(self.body())
        ref = made["reference"]
        with unittest.mock.patch.object(svc.revolut, "configured", return_value=True):
            self.assertIsNone(order["confirmedAt"])
            self.assertFalse(svc.card_payable(row(ref)))
            with unittest.mock.patch.object(svc.mailer, "configured", return_value=True), \
                    unittest.mock.patch.object(svc.mailer, "send",
                                               side_effect=svc.mailer.MailError("down")):
                svc.run_outbox_once()
            self.assertIsNone(row(ref)["confirmed_at"])     # the mail did not go
            with svc.connect() as conn:
                conn.execute("UPDATE outbox SET next_try_at = 0 WHERE done_at IS NULL")
            with unittest.mock.patch.object(svc.mailer, "configured", return_value=True), \
                    unittest.mock.patch.object(svc.mailer, "send"):
                svc.run_outbox_once()
            self.assertIsNotNone(row(ref)["confirmed_at"])
            self.assertTrue(svc.card_payable(row(ref)))
        # From here on a request to cancel is only a request.
        svc.record_withdrawal({"reference": ref, "token": made["accessToken"],
                               "name": "B", "email": "buyer@example.com", "confirm": True})
        self.assertEqual(row(ref)["status"], "awaiting_payment")

    def test_an_unmailed_confirmation_lapses_and_is_not_sent_later(self):
        made, _ = self.buy(self.body())
        ref = made["reference"]
        with svc.connect() as conn:
            conn.execute("UPDATE orders SET created_at = '2026-12-01T09:00:00+00:00'"
                         " WHERE reference = ?", (ref,))
        self.assertEqual(svc.lapse_held_once(), 1)
        self.assertEqual(self.events(ref)[2:], ["order.withdrawn", "request.lapsed"])
        with unittest.mock.patch.object(svc.mailer, "configured", return_value=True), \
                unittest.mock.patch.object(svc.mailer, "send") as send:
            self.assertIsNone(svc.send_confirmation({
                "reference": ref, "token": made["accessToken"], "email": "a@b.c"}))
        send.assert_not_called()

    def test_published_terms_do_not_change_quietly(self):
        with open(svc.TERMS_PATH, encoding="utf-8") as fh:
            data = json.load(fh)
        data["texts"]["en"] += " One more promise."
        changed = Path(_TMP) / "terms-changed.json"
        changed.write_text(json.dumps(data), encoding="utf-8")
        with unittest.mock.patch.object(svc, "TERMS_PATH", str(changed)):
            with self.assertRaisesRegex(RuntimeError, "without a new version"):
                svc.load_terms()

    def test_five_working_days(self):
        # Tuesday 22 December: 23, 24, (25 is Christmas), 28, 29, 30.
        self.assertEqual(str(svc.lapses_on("2026-12-22T20:00:00+00:00")), "2026-12-30")
        # Easter Monday 2027 is 29 March, 2026 was 6 April.
        self.assertIn(svc.date(2027, 3, 29), svc.holidays(2027))
        self.assertIn(svc.date(2026, 4, 6), svc.holidays(2026))
        self.assertEqual(str(svc.lapses_on("2027-03-26T09:00:00+00:00")), "2027-04-05")

    def test_an_order_nobody_confirmed_lapses(self):
        made, _ = self.buy(self.body("US"))
        ref = made["reference"]
        self.assertEqual(svc.lapse_held_once(), 0)
        with svc.connect() as conn:
            conn.execute("UPDATE orders SET created_at = '2026-12-01T09:00:00+00:00'"
                         " WHERE reference = ?", (ref,))
        # Too late to say yes, even before the sweep has run.
        self.assertEqual(svc.decide_order(ref, self.key(ref), True), "cancelled")
        self.assertEqual(self.events(ref)[2:], ["request.lapsed"])

    def test_an_order_not_yet_confirmed_can_be_taken_back(self):
        made, _ = self.buy(self.body("US"))
        ref = made["reference"]
        svc.record_withdrawal({"reference": ref, "token": made["accessToken"],
                               "name": "B", "email": "buyer@example.com", "confirm": True})
        self.assertEqual(svc.decide_order(ref, self.key(ref), True), "cancelled")
        self.assertNotIn("order.created", self.events(ref))

    def test_without_the_link_an_order_waiting_for_us_is_checked_first(self):
        made, _ = self.buy(self.body("US"))
        ref, key = made["reference"], self.key(made["reference"])
        svc.record_withdrawal({"reference": ref, "name": "Some <b>body</b>",
                               "email": CUSTOMER["email"], "confirm": True})
        order = svc.get_order(ref, made["accessToken"])
        self.assertEqual(order["status"], "awaiting_confirmation")
        self.assertFalse(order["withdrawal"]["byOrderLink"])
        # Sales hears of it, and a page opened before the notice confirms nothing.
        self.assertEqual(self.events(ref).count("request.staff"), 2)
        self.assertEqual(svc.decide_order(ref, key, True), "awaiting_confirmation")
        self.assertNotIn("order.created", self.events(ref))
        told = svc.notices(ref)
        page = svc.documents.staff_page(order, key, notices=told)
        _, text, html_body = svc.documents.staff_email(order, "https://x/?key=1", told)
        for paper in (page, text, html_body):
            self.assertIn("without the buyer", paper)
        for paper in (page, html_body):
            self.assertIn("Some &lt;b&gt;body", paper)
        seen = svc.re.search(r'name="seen" value="(\d+)"', page).group(1)
        self.assertEqual(svc.decide_order(ref, key, True, seen=seen), "awaiting_payment")

    def test_the_link_takes_it_back_after_somebody_elses_notice(self):
        made, _ = self.buy(self.body("US"))
        ref = made["reference"]
        body = {"reference": ref, "name": "B", "email": CUSTOMER["email"], "confirm": True}
        svc.record_withdrawal(body)
        svc.record_withdrawal({**body, "token": made["accessToken"]})
        self.assertEqual(svc.get_order(ref, made["accessToken"])["status"], "cancelled")
        self.assertNotIn("order.withdrawn", self.events(ref))

    def test_without_the_link_an_order_the_erp_has_is_left_to_the_erp(self):
        with unittest.mock.patch.object(svc, "ERP_DOCUMENTS", True):
            made, order = self.buy(self.body())      # not held, not confirmed yet
            self.assertEqual((order["status"], order["confirmedAt"]), ("awaiting_payment", None))
            ref = made["reference"]
            body = {"reference": ref, "name": "B", "email": CUSTOMER["email"], "confirm": True}
            svc.record_withdrawal(body)
            order = svc.get_order(ref, made["accessToken"])
            self.assertEqual(order["status"], "awaiting_payment")
            self.assertEqual(self.events(ref).count("order.withdrawn"), 1)
            self.assertNotIn("request.staff", self.events(ref))
            with svc.connect() as conn:
                sent = json.loads(conn.execute(
                    "SELECT payload FROM outbox JOIN orders o ON o.id = order_id WHERE"
                    " reference = ? AND kind = 'withdrawal.receipt'", (ref,)).fetchone()[0])
            _, text, _ = svc.documents.withdrawal_receipt(order, sent)
            self.assertIn("without your order link", text)
            self.assertNotIn("does not end the contract", text)
            svc.record_withdrawal({**body, "token": made["accessToken"]})
            self.assertEqual(svc.get_order(ref, made["accessToken"])["status"], "cancelled")

    def test_a_consumers_notice_on_an_order_waiting_for_us_goes_to_sales(self):
        made, _ = self.buy(self.body("US"))
        ref = made["reference"]
        with svc.connect() as conn:
            conn.execute("UPDATE orders SET customer = json_set(customer, '$.customerType',"
                         " 'consumer') WHERE reference = ?", (ref,))
        body = {"reference": ref, "name": "B", "email": CUSTOMER["email"], "confirm": True}
        svc.record_withdrawal(body)
        self.assertEqual(svc.get_order(ref, made["accessToken"])["status"],
                         "awaiting_confirmation")
        self.assertEqual(self.events(ref).count("request.staff"), 2)
        svc.record_withdrawal({**body, "token": made["accessToken"]})
        self.assertEqual(svc.get_order(ref, made["accessToken"])["status"], "withdrawn")
        self.assertEqual(svc.decide_order(ref, self.key(ref), True), "withdrawn")

    def test_only_the_countries_on_the_checkout_list(self):
        self.assertIn("country-not-served", self.ask(self.body("CN"))["blockers"])

    def test_the_erp_is_not_told_to_stop_an_order_it_never_got(self):
        made, _ = self.buy(self.body("US"))
        svc.record_withdrawal({"reference": made["reference"], "token": made["accessToken"],
                               "name": "B", "email": "buyer@example.com", "confirm": True})
        self.assertNotIn("order.withdrawn", self.events(made["reference"]))

    def test_what_a_company_has_to_say(self):
        good = self.body("US")
        cases = [
            ({**good, "customer": {**good["customer"], "company": " "}}, "company name"),
            ({**good, "customer": {**good["customer"], "registrationNumber": ""}}, "registration"),
            ({**good, "customer": {**good["customer"], "application": ""}}, "what product"),
            ({**good, "purpose": "fun"}, "what the motors are for"),
            ({**good, "businessDeclaration": "yes"}, "for the company"),
            ({**good, "termsVersion": "2.0"}, "terms have changed"),
        ]
        for body, message in cases:
            with self.assertRaisesRegex(svc.Invalid, message):
                self.buy(body)
        with self.assertRaises(svc.PriceChanged):
            self.buy(good, agreedGrossCents=None)

    def test_an_empty_shelf_is_not_the_only_lock(self):
        with unittest.mock.patch.object(svc, "ORDERS_OPEN", False):
            self.assertEqual(self.ask(self.body())["blockers"], ["not-open"])
            with self.assertRaisesRegex(svc.Invalid, "not-open"):
                self.buy(self.body())

    def test_the_staff_paper_escapes_what_the_buyer_typed(self):
        made, order = self.buy(self.body("US", application="<script>x</script>",
                                         company="Evil\r\nBcc: a@b.c"))
        subject, _, html_body = svc.documents.staff_email(order, "https://x/?key=1")
        self.assertNotIn("\n", subject)
        for paper in (html_body, svc.documents.staff_page(order, "k")):
            self.assertNotIn("<script>", paper)
        self.assertNotIn("<form", svc.documents.staff_page({**order, "status": "cancelled"}, "k"))

    def test_the_mails_go_to_the_right_people(self):
        made, _ = self.buy(self.body("US"))
        key = self.key(made["reference"])
        with unittest.mock.patch.object(svc.mailer, "configured", return_value=True), \
                unittest.mock.patch.object(svc.mailer, "send") as send:
            svc.run_outbox_once()
        calls = {c.args[0]: c for c in send.call_args_list if made["reference"] in c.args[1]}
        self.assertEqual(set(calls), {CUSTOMER["email"], svc.STAFF_MAIL})
        self.assertIn(key, calls[svc.STAFF_MAIL].args[2])
        self.assertNotIn(key, "".join(calls[CUSTOMER["email"]].args[2:]))
        self.assertIn("do not pay yet", calls[CUSTOMER["email"]].args[2])


class PapersFromTheErp(unittest.TestCase):
    """One proforma, the ERP's. It carries our confirmation, and a transfer booked
    against it pays the order (owner, 2026-12-23: not only cards)."""

    body, ask, buy, events = (
        CompaniesOnly.body, CompaniesOnly.ask, CompaniesOnly.buy, CompaniesOnly.events)

    def setUp(self):
        CompaniesOnly.setUp(self)
        self.sent, self.fetch_fails = [], False

        def erp(method, path, payload=None, raw_pdf=False):
            if raw_pdf and self.fetch_fails:
                raise svc.ErpError("down")
            return b"%PDF " + path.encode() if raw_pdf else {}

        def send(to, subject, text, html=None, bcc=True, pdf=None):
            self.sent.append((subject, text, pdf))

        for patcher in (unittest.mock.patch.object(svc, "ERP_DOCUMENTS", True),
                        unittest.mock.patch.object(svc, "erp_call", erp),
                        unittest.mock.patch.object(svc.mailer, "configured", lambda: True),
                        unittest.mock.patch.object(svc.mailer, "send", send)):
            patcher.start()
            self.addCleanup(patcher.stop)
        self.sweep()
        self.sent.clear()

    def tearDown(self):
        with svc.connect() as conn:
            conn.execute("UPDATE outbox SET done_at = 'x' WHERE done_at IS NULL")

    def sweep(self):
        with svc.connect() as conn:
            conn.execute("UPDATE outbox SET next_try_at = 0 WHERE done_at IS NULL")
        svc.run_outbox_once()

    def pi(self, order, pid="p1", **changes):
        return {"id": pid, "number": f"PI-{pid}", "issuedAt": "2027-01-11T09:00:00+00:00",
                "validUntil": "2027-01-25", "grossCents": order["grossCents"],
                "currency": "EUR", "paidAt": None, **changes}

    def say(self, made, proforma=None, invoices=()):
        svc.record_documents(made["reference"], {
            "reference": made["reference"], "proforma": proforma, "invoices": list(invoices)})
        self.sweep()
        return svc.get_order(made["reference"], made["accessToken"])

    def ordered(self):
        made, order = self.buy(self.body())
        self.sweep()
        return made, order

    def confirmed(self):
        made, order = self.ordered()
        order = self.say(made, self.pi(order))
        self.sent.clear()
        return made, order

    def test_the_buyer_first_hears_that_we_have_the_order(self):
        made, order = self.ordered()
        self.assertEqual(self.events(made["reference"]), ["order.created", "request.received"])
        self.assertIn("Please do not pay yet", self.sent[0][1])
        self.assertIsNone(order["confirmedAt"])

    def test_the_log_never_holds_the_key_of_an_order(self):
        handler = svc.ShopHandler.__new__(svc.ShopHandler)
        handler.client_address = ("127.0.0.1", 1)
        with self.assertLogs(svc.log, "INFO") as seen:
            handler.log_message('"%s" %s', "GET /api/shop/orders/EM-1?token=s3cret&lang=en HTTP/1.1", 200)
            handler.log_message('"%s" %s', "GET /api/shop/staff/orders/EM-1?key=s3cret HTTP/1.1", 200)
        self.assertNotIn("s3cret", "".join(seen.output))
        self.assertIn("token=...&lang=en HTTP/1.1", seen.output[0])

    def test_two_sweeps_at_once_send_one_mail(self):
        """2026-12-23: the request and the background sweep each sent the same mail."""
        self.buy(self.body())
        with svc.connect() as conn:
            conn.execute("UPDATE outbox SET done_at = NULL, next_try_at = 0"
                         " WHERE id = (SELECT MAX(id) FROM outbox)")
        pushed, start = [], threading.Barrier(4)

        def slow(row):
            pushed.append(row["id"])
            time.sleep(0.2)

        def sweep():
            start.wait()
            svc.run_outbox_once()

        with unittest.mock.patch.object(svc, "push_event", slow):
            threads = [threading.Thread(target=sweep) for _ in range(4)]
            for thread in threads:
                thread.start()
            for thread in threads:
                thread.join()
        self.assertTrue(pushed)
        self.assertEqual(len(pushed), len(set(pushed)))

    def test_the_answer_of_the_live_erp_is_understood(self):
        """The shape of the ERP's own sample of 2026-12-23, invented data."""
        made, order = self.ordered()
        self.sent.clear()
        ref, cents = made["reference"], order["grossCents"]
        stamp = "2026-12-23T07:01:19.100000+00:00"
        proforma = {"id": 6273, "number": "PI-SI-2026-0013", "issuedAt": stamp,
                    "validUntil": "2027-01-22", "grossCents": cents, "currency": "EUR",
                    "paidAt": None}

        def paper(pid, number, kind, gross):
            return {"id": pid, "number": number, "kind": kind, "issuedAt": stamp,
                    "grossCents": gross, "currency": "EUR", "cancelled": False}

        answer = [{"reference": ref, "proforma": proforma, "invoices": []}]
        fetched = []

        def erp(method, path, payload=None, raw_pdf=False):
            if raw_pdf:
                fetched.append(path)
                return b"%PDF"
            return answer if path.startswith("/order-documents?") else {}

        with unittest.mock.patch.object(svc, "erp_call", erp):
            svc.poll_documents_once()
            self.sweep()
            self.assertTrue(svc.get_order(ref, made["accessToken"])["confirmedAt"])
            answer[0]["proforma"] = {**proforma, "paidAt": "2026-12-23T07:01:18.943348+00:00"}
            answer[0]["invoices"] = [
                paper(6274, "INV-SI-2026-0010", "commercial", 13664),
                paper(6275, "INV-SI-2026-0011", "commercial", 12200),
                paper(6276, "CN-SI-2026-0001", "credit_note", -13664)]
            for _ in range(2):
                svc.poll_documents_once()
                self.sweep()
        self.assertEqual(svc.get_order(ref, made["accessToken"])["status"], "paid")
        self.assertEqual(sorted(fetched), [f"/documents/{n}/pdf" for n in range(6273, 6277)])
        self.assertEqual([pdf[0] for _, _, pdf in self.sent if pdf], [
            "PI-SI-2026-0013.pdf", "INV-SI-2026-0010.pdf", "INV-SI-2026-0011.pdf",
            "CN-SI-2026-0001.pdf"])

    def test_the_first_proforma_brings_confirmation_terms_and_pdf_once(self):
        made, order = self.ordered()
        self.sent.clear()
        for _ in range(3):
            order = self.say(made, self.pi(order))
        self.assertEqual(len(self.sent), 1)
        subject, text, pdf = self.sent[0]
        self.assertIn("We confirm your order", text)
        self.assertIn("CISG", text)
        self.assertEqual(pdf, ("PI-p1.pdf", b"%PDF /documents/p1/pdf"))
        self.assertTrue(order["confirmedAt"])
        self.assertEqual([d["number"] for d in order["documents"]], ["PI-p1"])

    def test_no_pdf_no_confirmation(self):
        made, order = self.ordered()
        self.sent.clear()
        self.fetch_fails = True
        order = self.say(made, self.pi(order))
        self.assertEqual((self.sent, order["confirmedAt"], order["documents"]), ([], None, []))
        self.fetch_fails = False
        self.sweep()
        self.assertEqual(len(self.sent), 1)

    def test_a_proforma_for_another_total_is_not_used(self):
        made, order = self.ordered()
        self.sent.clear()
        for wrong in ({"grossCents": order["grossCents"] + 1}, {"currency": "USD"}):
            order = self.say(made, self.pi(order, paidAt="2027-01-12T00:00:00+00:00", **{
                "grossCents": order["grossCents"], **wrong}))
        self.assertEqual((order["status"], order["confirmedAt"], self.sent),
                         ("awaiting_payment", None, []))

    def test_a_transfer_pays_the_order_once(self):
        made, order = self.confirmed()
        for _ in range(3):
            order = self.say(made, self.pi(order, paidAt="2027-01-12T00:00:00+00:00"))
        self.assertEqual((order["status"], order["payment"]["paidAt"], len(self.sent)),
                         ("paid", "2027-01-12T00:00:00+00:00", 1))
        self.assertIn("We have received your payment", self.sent[0][1])
        # The ERP told us: it is not told back, that would book the money twice.
        self.assertNotIn("order.paid", self.events(made["reference"]))

    def test_paid_before_the_confirmation_went_out_still_gets_the_confirmation(self):
        made, order = self.ordered()
        self.sent.clear()
        paid = self.pi(order, paidAt="2027-01-12T00:00:00+00:00")
        self.assertEqual(self.say(made, paid)["status"], "awaiting_payment")
        self.assertEqual(self.say(made, paid)["status"], "paid")
        self.assertIn("We confirm your order", self.sent[0][1])

    def test_a_payment_taken_back_in_the_erp_reopens_the_order(self):
        made, order = self.confirmed()
        self.say(made, self.pi(order, paidAt="2027-01-12T00:00:00+00:00"))
        order = self.say(made, self.pi(order))
        self.assertEqual((order["status"], order["payment"]["paidAt"]), ("awaiting_payment", None))

    def test_a_replacement_is_mailed_and_the_old_one_disappears(self):
        made, order = self.confirmed()
        order = self.say(made, self.pi(order, "p2"))
        order = self.say(made, self.pi(order, "p2"))
        self.assertEqual([m[2][0] for m in self.sent], ["PI-p2.pdf"])
        self.assertIn("replaces", self.sent[0][1])
        self.assertEqual([d["id"] for d in order["documents"]], ["p2"])

    def test_invoice_and_credit_note_are_mailed_once_a_cancelled_one_never(self):
        made, order = self.confirmed()
        def inv(iid, kind="commercial", **c):
            return {"id": iid, "number": iid.upper(), "kind": kind, "issuedAt": "2027-01-13",
                    "grossCents": 100, "currency": "EUR", "cancelled": False, **c}
        papers = [inv("i1"), inv("i2", cancelled=True), inv("i3", "a-kind-we-do-not-know"),
                  inv("c1", "credit_note", grossCents=-100),
                  inv("a1", "advance"), inv("a2", "advance_credit", grossCents=-100)]
        paid = self.pi(order, paidAt="2027-01-12T00:00:00+00:00")
        for _ in range(2):
            order = self.say(made, paid, papers)
        self.assertEqual([m[2][0] for m in self.sent if m[2]], ["I1.pdf", "C1.pdf", "A1.pdf", "A2.pdf"])
        self.assertEqual({d["id"] for d in order["documents"]}, {"p1", "i1", "c1", "a1", "a2"})

    def test_every_paper_of_the_erp_has_its_mail_in_every_language(self):
        for lang in svc.documents.T:
            texts = {svc.documents.document_email({"reference": "EM-1"}, kind, "N-7", lang)[:2]
                     for kind in svc.ERP_PAPERS}
            self.assertEqual(len(texts), len(svc.ERP_PAPERS), lang)
            self.assertTrue(all("N-7" in subject for subject, _ in texts), lang)

    def test_an_ended_order_is_neither_confirmed_nor_paid_but_gets_its_credit_note(self):
        made, order = self.ordered()
        with svc.connect() as conn:
            row = conn.execute("SELECT * FROM orders WHERE reference = ?",
                               (made["reference"],)).fetchone()
            svc._end_held(conn, row, "lapsed")
        self.sweep()
        self.sent.clear()
        order = self.say(made, self.pi(order, paidAt="2027-01-12T00:00:00+00:00"), [
            {"id": "c9", "number": "CN-9", "kind": "credit_note", "issuedAt": None,
             "grossCents": -5, "currency": "EUR", "cancelled": False}])
        self.assertEqual(order["status"], "cancelled")
        self.assertEqual([m[2][0] for m in self.sent], ["CN-9.pdf"])

    def test_a_transfer_closes_the_open_card_page(self):
        made, order = self.confirmed()
        closed = []
        remote = {"id": "rev-x", "state": "pending", "amountCents": order["grossCents"],
                  "currency": "EUR", "reference": made["reference"]}
        with svc.connect() as conn:
            conn.execute("DELETE FROM payments")
            conn.execute(
                """INSERT INTO payments (order_id, provider, provider_id, checkout_url, state,
                       amount_cents, currency, created_at, checked_at)
                   SELECT id, 'revolut', 'rev-x', 'u', 'pending', ?, 'EUR', 'x', 0
                   FROM orders WHERE reference = ?""", (order["grossCents"], made["reference"]))
        self.say(made, self.pi(order, paidAt="2027-01-12T00:00:00+00:00"))

        def cancel(oid):
            closed.append(oid)
            remote["state"] = "cancelled"
        with unittest.mock.patch.object(svc.revolut, "get_order", lambda oid: dict(remote)), \
             unittest.mock.patch.object(svc.revolut, "cancel_order", cancel):
            svc.poll_payments_once()
        self.assertEqual(closed, ["rev-x"])
        self.assertEqual(svc.get_order(made["reference"], made["accessToken"])["status"], "paid")

    def test_the_poll_survives_one_unreadable_answer(self):
        bad, _ = self.ordered()
        made, order = self.ordered()
        rows = [{"reference": bad["reference"], "proforma": {
                    "grossCents": order["grossCents"], "currency": "EUR"}},
                {"reference": made["reference"], "proforma": self.pi(order), "invoices": []},
                {"reference": "EM-000000-NOTOURS", "proforma": self.pi(order)}]
        with unittest.mock.patch.object(svc, "erp_call", lambda *a, **k: rows):
            svc.poll_documents_once()
        self.assertIn("order.confirmation", self.events(made["reference"]))
        self.assertNotIn("order.confirmation", self.events(bad["reference"]))


class EveryLanguageOfThePaperwork(unittest.TestCase):
    ORDER = {
        "reference": "EM-1", "createdAt": "2026-12-22T10:00:00+00:00",
        "customer": {"name": "Ana", "address": {"line1": "Ulica 1", "postcode": "1000",
                                                "city": "Ljubljana", "country": "SI"}},
        "lines": [{"sku": "CIANO14 40_12", "title": "Motor", "quantity": 1,
                   "net_cents": 10000, "gross_cents": 12200}],
        "shipping": {"service": "selection", "netCents": 1200, "grossCents": 1464},
        "vatTreatment": {"kind": "domestic", "rateBp": 2200},
        "netCents": 11200, "vatCents": 2464, "grossCents": 13664,
    }

    def papers(self, lang):
        d, order = svc.documents, self.ORDER
        wd = {"submittedAt": "2026-12-22T10:00:00+00:00", "statement": "x"}
        return {
            "proforma": d.proforma_html(order, lang),
            "confirmation": "\n".join(d.confirmation_email(order, lang, "tok")),
            "paid": "\n".join(d.payment_email(order, lang, "tok")),
            "shipped": "\n".join(d.shipped_email(order, {"carrier": "DPD"}, lang, "tok")),
            "consumer": "\n".join(d.withdrawal_receipt(order, {**wd, "statutory": True}, lang)),
            "business": "\n".join(d.withdrawal_receipt(order, {**wd, "statutory": False}, lang)),
            "request": "\n".join(d.request_email(order, lang, "tok")),
            "lapsed": "\n".join(d.request_email(order, lang, "tok", kind="lapsed")),
            "taken back": "\n".join(d.withdrawal_receipt(
                order, {**wd, "statutory": False, "takenBack": True}, lang)),
            "to check": "\n".join(d.withdrawal_receipt(
                order, {**wd, "statutory": False, "toCheck": True}, lang)),
            "declined": "\n".join(d.request_email(order, lang, "tok", kind="declined", reason="x")),
        }

    def test_the_languages_have_the_same_texts(self):
        texts = svc.documents.T
        self.assertEqual(set(texts), {"en", "sl", "zh"})
        for lang in ("sl", "zh"):
            self.assertEqual(set(texts[lang]), set(texts["en"]), lang)

    def test_every_letter_carries_the_company_particulars(self):
        for lang in ("en", "sl", "zh"):
            for name, paper in self.papers(lang).items():
                with self.subTest(lang=lang, paper=name):
                    for fact in ("MOTRES d.o.o.", "Kotnikova ulica 34", "7255691000",
                                 "SI22399933", "13.000,00" if lang == "sl" else "13000.00"):
                        self.assertIn(fact, paper)

    def test_slovenian_paper_is_slovenian(self):
        papers = self.papers("sl")
        self.assertIn('<html lang="sl">', papers["proforma"])
        self.assertIn("136,64 €", papers["proforma"])
        self.assertIn("Standardna dostava", papers["proforma"])
        self.assertIn("/sl/order/?ref=EM-1&token=tok", papers["confirmation"])
        for paper in papers.values():
            for english in ("Delivery", "Total", "Your order", "Reg. No.", "€136"):
                self.assertNotIn(english, paper)


class WhereAPostMayComeFrom(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.httpd = svc.ThreadingHTTPServer(("127.0.0.1", 0), svc.ShopHandler)
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()

    def post(self, path, body=b"{}", **headers):
        conn = http.client.HTTPConnection("127.0.0.1", self.httpd.server_port, timeout=10)
        conn.request("POST", "/api/shop" + path, body, {
            "Content-Type": "application/json", **headers})
        answer = conn.getresponse()
        text = answer.read().decode()
        conn.close()
        return answer.status, text

    def test_only_our_own_pages_and_only_json(self):
        ours = sorted(svc.ALLOWED_ORIGINS)[0]
        plain = {"Content-Type": "text/plain"}
        for path in ("/quote", "/orders", "/withdrawals", "/orders/EM-1/pay"):
            for foreign in ("https://example.com", "null"):
                self.assertEqual(self.post(path, Origin=foreign)[0], 403, path)
            status, text = self.post(path, Origin=ours, **plain)
            self.assertEqual(status, 400)
            self.assertIn("application/json", text)
            # Ours, or not a browser: the route itself answers.
            for allowed in ({"Origin": ours}, {}):
                status, text = self.post(path, **allowed)
                self.assertNotEqual(status, 403)
                self.assertNotIn("application/json", text)

    def test_a_page_that_fails_still_gets_an_answer(self):
        """Without one the connection just closes, and nginx answers 502 instead."""
        with unittest.mock.patch.object(svc, "stock_view", side_effect=OSError("disk")), \
                self.assertLogs(svc.log, "ERROR"):
            conn = http.client.HTTPConnection("127.0.0.1", self.httpd.server_port, timeout=10)
            conn.request("GET", "/api/shop/stock")
            answer = conn.getresponse()
            self.assertEqual((answer.status, json.loads(answer.read())),
                             (500, {"error": "internal error"}))
            conn.close()

    def test_a_body_of_the_wrong_shape_is_a_bad_request_not_our_error(self):
        line = '{"destinationCountry": "SI", "lines": [{"sku": "CIANO14 40_12", "quantity": %s}]}'
        for path, body in (
            ("/quote", "[]"), ("/quote", "7"), ("/quote", "null"), ("/orders", '["x"]'),
            ("/withdrawals", '"x"'), ("/orders/EM-1/pay", "[1]"),
            ("/quote", line % "1e999"), ("/quote", line % "2.7"), ("/quote", line % "true"),
            ("/quote", line % "NaN"),
        ):
            with self.subTest(path=path, body=body), \
                    unittest.mock.patch.object(svc.log, "exception"):
                self.assertEqual(self.post(path, body.encode())[0], 400)
        with fake_shipping():       # a whole number is a number however it is written
            self.assertEqual(self.post("/quote", (line % "2.0").encode())[0], 200)

    def test_half_an_emoji_does_not_stop_an_order(self):
        """A text cut in the middle of an emoji cannot be stored as it is."""
        with unittest.mock.patch.object(svc, "create_order", return_value={}) as made:
            self.assertEqual(self.post("/orders", b'{"note": "asap \\ud83d"}')[0], 201)
        self.assertEqual(made.call_args.args[0], {"note": "asap ?"})

    def test_a_slow_mail_server_does_not_keep_the_buyer_waiting(self):
        """The order is recorded before anything is sent. nginx gives up after 30
        seconds, and the buyer would read an error about an order that exists."""
        ours = sorted(svc.ALLOWED_ORIGINS)[0]
        for path, made_by in (("/orders", "create_order"), ("/withdrawals", "record_withdrawal")):
            release = threading.Event()
            with unittest.mock.patch.object(svc, made_by, return_value={"reference": "EM-1"}), \
                    unittest.mock.patch.object(svc, "HAND_ON_WAIT", 0.3), \
                    unittest.mock.patch.object(svc, "run_outbox_once", lambda: release.wait(9)):
                began = time.monotonic()
                self.assertEqual(self.post(path, Origin=ours), (201, '{"reference": "EM-1"}'))
                self.assertLess(time.monotonic() - began, 5, path)
                release.set()

    def test_an_order_that_is_recorded_is_never_answered_with_an_error(self):
        ours = sorted(svc.ALLOWED_ORIGINS)[0]
        with unittest.mock.patch.object(svc, "create_order", return_value={"reference": "EM-1"}), \
                unittest.mock.patch.object(svc, "run_outbox_once", side_effect=OSError("disk")), \
                self.assertLogs(svc.log, "ERROR"):
            self.assertEqual(self.post("/orders", Origin=ours)[0], 201)

    def test_the_staff_form_works_from_its_own_page(self):
        status, _ = self.post("/staff/orders/EM-1", Origin="null", **{
            "Content-Type": "application/x-www-form-urlencoded"})
        self.assertEqual(status, 404)   # the key decides, and there was none


if __name__ == "__main__":
    unittest.main(verbosity=2)


class Shipments(unittest.TestCase):
    """The ERP books and follows parcels; the shop repeats what it says."""

    PARCEL = {"id": 12, "carrier": "DPD", "service": "regular_plus",
              "trackingNo": "0099", "trackingUrl": "https://track.example/0099",
              "status": "preparing", "handedOverAt": None, "deliveredAt": None}

    def order(self, key):
        with fake_shipping():
            made = place({**cart(), "requestId": key, "customer": CUSTOMER})
        with svc.connect() as conn:      # the ERP has accepted the order
            conn.execute("UPDATE outbox SET done_at = 'x' WHERE done_at IS NULL")
        return made["reference"], made["accessToken"]

    def say(self, ref, **parcel):
        svc.record_shipments(ref, [{**self.PARCEL, **parcel}])

    def mails(self, ref):
        with svc.connect() as conn:
            return conn.execute(
                "SELECT COUNT(*) FROM outbox e JOIN orders o ON o.id = e.order_id"
                " WHERE o.reference = ? AND e.kind = 'shipment.sent'", (ref,)).fetchone()[0]

    def test_a_label_or_a_tracking_number_is_not_a_dispatch(self):
        ref, token = self.order("req-ship-001")
        self.say(ref)                    # tracking number is there, parcel is not
        order = svc.get_order(ref, token)
        self.assertEqual(order["status"], "awaiting_payment")
        self.assertEqual(order["shipments"][0]["status"], "preparing")
        self.assertEqual(self.mails(ref), 0)

    def test_hand_over_mails_once_however_often_the_erp_is_asked(self):
        ref, token = self.order("req-ship-002")
        for _ in range(3):
            self.say(ref, status="handed_over")
        self.assertEqual(svc.get_order(ref, token)["status"], "shipped")
        self.assertEqual(self.mails(ref), 1)

    def test_two_parcels_are_two_mails_and_delivered_needs_both(self):
        ref, token = self.order("req-ship-003")
        self.say(ref, status="handed_over")
        self.say(ref, id=13, status="handed_over")
        self.say(ref, status="delivered")
        self.assertEqual(svc.get_order(ref, token)["status"], "shipped")
        self.say(ref, id=13, status="delivered")
        self.assertEqual(svc.get_order(ref, token)["status"], "delivered")
        self.assertEqual(self.mails(ref), 2)

    def test_a_scan_does_not_undo_a_withdrawal(self):
        ref, token = self.order("req-ship-004")
        svc.record_withdrawal({"reference": ref, "token": token, "name": "Buyer",
                               "email": CUSTOMER["email"], "confirm": True})
        self.say(ref, status="handed_over")
        self.assertEqual(svc.get_order(ref, token)["status"], "withdrawn")

    def test_only_a_plain_https_link_reaches_the_customer(self):
        ref, token = self.order("req-ship-005")
        self.say(ref, trackingUrl="javascript:alert(1)")
        self.assertIsNone(svc.get_order(ref, token)["shipments"][0]["trackingUrl"])

    def test_nonsense_from_the_erp_is_ignored(self):
        ref, token = self.order("req-ship-006")
        self.say(ref, status="teleported")
        self.assertEqual(svc.get_order(ref, token)["shipments"], [])

    def test_the_poll_asks_only_about_orders_under_way(self):
        done, _ = self.order("req-ship-007")
        self.say(done, status="delivered")
        open_, _ = self.order("req-ship-008")
        asked = []

        def erp(method, path, payload=None):
            asked.append(path)
            return [{"reference": open_, "shipments": [{**self.PARCEL, "status": "handed_over"}]}]

        with unittest.mock.patch.object(svc, "erp_call", erp):
            svc.poll_shipments_once()
        self.assertIn(open_, asked[0])
        self.assertNotIn(done, "".join(asked))
        self.assertEqual(self.mails(open_), 1)

    def test_the_mail_carries_the_tracking_link_in_both_languages(self):
        ref, token = self.order("req-ship-009")
        order = svc.get_order(ref, token)
        for lang in ("en", "zh"):
            subject, text, body = svc.documents.shipped_email(order, self.PARCEL, lang, token)
            self.assertIn(ref, subject)
            for part in (text, body):
                self.assertIn("https://track.example/0099", part)
                self.assertIn("DPD", part)


class CardPayments(unittest.TestCase):
    """Only Revolut's own "completed", for the right money, pays an order."""

    def setUp(self):
        self.remote = {}      # what Revolut holds, by its order id
        self.cancelled = []
        self.created = 0

        def create(reference, amount, currency, email, redirect_url):
            self.created += 1
            oid = f"rev-{reference}-{self.created}"
            self.redirect = redirect_url
            self.remote[oid] = {
                "id": oid, "state": "pending", "amountCents": amount, "currency": currency,
                "reference": reference, "checkoutUrl": f"https://checkout.example/{oid}"}
            return dict(self.remote[oid])

        def cancel(oid):
            self.cancelled.append(oid)
            self.remote[oid]["state"] = "cancelled"

        for name, value in (("SECRET_KEY", "test"), ("create_order", create),
                            ("get_order", lambda oid: dict(self.remote[oid])),
                            ("cancel_order", cancel)):
            patch = unittest.mock.patch.object(svc.revolut, name, value)
            patch.start()
            self.addCleanup(patch.stop)
        # Payments left open by another test are not in this test's Revolut.
        with svc.connect() as conn:
            conn.execute("DELETE FROM payments")

    def tearDown(self):
        # The database is shared and a sweep takes 50 events; leave no backlog.
        with svc.connect() as conn:
            conn.execute("UPDATE outbox SET done_at = 'x' WHERE done_at IS NULL")

    def order(self, key):
        with fake_shipping():
            made = place({**cart(), "requestId": key, "customer": CUSTOMER})
        return made["reference"], made["accessToken"]

    def finish(self, state="completed", **changes):
        for order in self.remote.values():
            order.update(state=state, **changes)
        svc.poll_payments_once()

    def events(self, ref, kind):
        with svc.connect() as conn:
            return [json.loads(r["payload"]) for r in conn.execute(
                "SELECT e.payload FROM outbox e JOIN orders o ON o.id = e.order_id"
                " WHERE o.reference = ? AND e.kind = ?", (ref, kind))]

    def test_a_completed_payment_pays_the_order_once(self):
        ref, token = self.order("req-pay-001")
        svc.start_payment(ref, token)
        self.assertEqual(svc.get_order(ref, token)["status"], "awaiting_payment")
        self.finish()
        self.finish()
        order = svc.get_order(ref, token)
        self.assertEqual(order["status"], "paid")
        self.assertFalse(order["payment"]["canPayByCard"])
        event, = self.events(ref, "order.paid")
        self.assertEqual((event["amountCents"], event["currency"], event["afterWithdrawal"]),
                         (order["grossCents"], "EUR", False))
        self.assertEqual(len(self.events(ref, "payment.receipt")), 1)

    def test_two_clicks_open_one_page(self):
        ref, token = self.order("req-pay-002")
        self.assertEqual(svc.start_payment(ref, token), svc.start_payment(ref, token))
        self.assertEqual(self.created, 1)

    def test_an_expired_page_can_be_replaced(self):
        ref, token = self.order("req-pay-003")
        svc.start_payment(ref, token)
        self.finish("failed")
        self.assertEqual(svc.get_order(ref, token)["status"], "awaiting_payment")
        svc.start_payment(ref, token)
        self.assertEqual(self.created, 2)

    def test_money_that_does_not_match_does_not_pay(self):
        for i, wrong in enumerate(({"amountCents": 1}, {"currency": "USD"},
                                   {"reference": "EM-000000-OTHER1"})):
            with self.subTest(wrong):
                ref, token = self.order(f"req-pay-004-{i}")
                svc.start_payment(ref, token)
                self.finish(**wrong)
                order = svc.get_order(ref, token)
                self.assertEqual(order["status"], "awaiting_payment")
                self.assertFalse(order["payment"]["canPayByCard"])
                with self.assertRaises(svc.Invalid):
                    svc.start_payment(ref, token)
                # The ERP hears what really arrived; the customer gets no receipt.
                event, = self.events(ref, "order.paid")
                self.assertEqual(event["amountCents"],
                                 wrong.get("amountCents", order["grossCents"]))
                self.assertEqual(event["currency"], wrong.get("currency", "EUR"))
                self.assertEqual(self.events(ref, "payment.receipt"), [])

    def test_paying_twice_is_refused_even_before_the_poll_noticed(self):
        ref, token = self.order("req-pay-005")
        svc.start_payment(ref, token)
        self.remote[f"rev-{ref}-1"]["state"] = "completed"
        with self.assertRaises(svc.Invalid):
            svc.start_payment(ref, token)
        self.assertEqual(svc.get_order(ref, token)["status"], "paid")

    def test_when_revolut_is_silent_no_second_page_is_opened(self):
        ref, token = self.order("req-pay-006")
        svc.start_payment(ref, token)
        with unittest.mock.patch.object(svc.revolut, "get_order",
                                        side_effect=svc.revolut.RevolutError("down")):
            with self.assertRaises(svc.PaymentUnavailable):
                svc.start_payment(ref, token)
            svc.poll_payments_once()      # logs, does not raise
            svc.refresh_for_view(ref, token)
        self.assertEqual(self.created, 1)

    def test_withdrawing_closes_the_payment_page(self):
        ref, token = self.order("req-pay-007")
        svc.start_payment(ref, token)
        self.withdraw(ref, token)
        svc.poll_payments_once()
        self.assertEqual(self.cancelled, [f"rev-{ref}-1"])
        with self.assertRaises(svc.Invalid):
            svc.start_payment(ref, token)

    def test_money_after_a_withdrawal_is_flagged_for_refund(self):
        ref, token = self.order("req-pay-008")
        svc.start_payment(ref, token)
        self.withdraw(ref, token)
        self.finish()
        self.assertEqual(svc.get_order(ref, token)["status"], "withdrawn")
        event, = self.events(ref, "order.paid")
        self.assertTrue(event["afterWithdrawal"])
        self.assertEqual(self.events(ref, "payment.receipt"), [])

    def test_what_the_erp_refuses_for_good_is_not_sent_again(self):
        for code, stays_due in ((422, False), (409, False), (404, True), (500, True)):
            with self.subTest(code):
                self.tearDown()      # only this payment is in the outbox
                ref, token = self.order(f"req-pay-020-{code}")
                svc.start_payment(ref, token)
                self.finish()

                def erp(method, path, payload=None):
                    if path == "/sales-order-payments":
                        error = svc.ErpError(f"HTTP {code}")
                        error.status = code
                        raise error
                    return {}

                with unittest.mock.patch.object(svc, "erp_call", erp), \
                        self.assertLogs("shop", "WARNING"):
                    svc.run_outbox_once()
                with svc.connect() as conn:
                    row = conn.execute(
                        "SELECT attempts, done_at, last_error FROM outbox"
                        " WHERE kind = 'order.paid' ORDER BY id DESC LIMIT 1").fetchone()
                self.assertIsNone(row["done_at"])
                self.assertIn(str(code), row["last_error"])
                self.assertEqual(row["attempts"] < svc.OUTBOX_MAX_ATTEMPTS, stays_due)

    def test_only_the_production_host_counts_as_live_money(self):
        for url, expected in (("https://merchant.revolut.com", "live"),
                              ("https://sandbox-merchant.revolut.com", "sandbox"),
                              ("http://127.0.0.1:8095", "sandbox")):
            with unittest.mock.patch.object(svc.revolut, "BASE_URL", url):
                self.assertEqual(svc.revolut.environment(), expected)
        ref, token = self.order("req-pay-021")
        svc.start_payment(ref, token)
        self.finish()
        self.assertEqual(self.events(ref, "order.paid")[0]["environment"], "sandbox")

    def withdraw(self, ref, token):
        svc.record_withdrawal({"reference": ref, "token": token, "name": "Buyer",
                               "email": CUSTOMER["email"], "confirm": True})

    def test_a_stranger_gets_nothing_and_revolut_never_sees_the_token(self):
        ref, token = self.order("req-pay-009")
        self.assertIsNone(svc.start_payment(ref, "wrong"))
        svc.start_payment(ref, token)
        self.assertNotIn(token, self.redirect)

    def test_an_order_past_its_price_guarantee_is_not_payable(self):
        ref, token = self.order("req-pay-010")
        with svc.connect() as conn:
            conn.execute("UPDATE orders SET created_at = '2026-01-01T00:00:00+00:00'"
                         " WHERE reference = ?", (ref,))
        self.assertFalse(svc.get_order(ref, token)["payment"]["canPayByCard"])
        with self.assertRaises(svc.Invalid):
            svc.start_payment(ref, token)

    def test_without_a_key_there_is_no_card_button(self):
        ref, token = self.order("req-pay-011")
        with unittest.mock.patch.object(svc.revolut, "SECRET_KEY", ""):
            self.assertFalse(svc.get_order(ref, token)["payment"]["canPayByCard"])
            with self.assertRaises(svc.Invalid):
                svc.start_payment(ref, token)

    def test_the_mail_and_the_proforma_say_it_is_paid(self):
        ref, token = self.order("req-pay-012")
        svc.start_payment(ref, token)
        self.finish()
        order = svc.get_order(ref, token)
        for lang in ("en", "zh"):
            subject, text, body = svc.documents.payment_email(order, lang, token)
            self.assertIn(ref, subject)
            for part in (text, body):
                self.assertIn(svc.format_eur(order["grossCents"]), part)
        self.assertIn("Nothing more is due", svc.documents.proforma_html(order, "en"))


class RevolutClient(unittest.TestCase):
    ANSWER = {"id": "abc", "state": "PENDING", "amount": 18300, "currency": "EUR",
              "merchant_order_data": {"reference": "EM-1"},
              "checkout_url": "https://checkout.revolut.com/payment-link/x"}

    def call(self, answer, fn):
        seen = []

        class Resp:
            def __enter__(self):
                return self

            def __exit__(self, *a):
                return False

            def read(self):
                return json.dumps(answer).encode()

        def opened(req, timeout=None):
            seen.append(req)
            return Resp()

        with unittest.mock.patch.object(svc.revolut, "SECRET_KEY", "sk_test"), \
                unittest.mock.patch("urllib.request.urlopen", opened):
            return fn(), seen

    def test_the_order_is_asked_for_in_cents_with_our_reference(self):
        made, (req,) = self.call(self.ANSWER, lambda: svc.revolut.create_order(
            "EM-1", 18300, "EUR", "b@example.com", "https://emotres.com/order/"))
        sent = json.loads(req.data)
        self.assertEqual((sent["amount"], sent["currency"], sent["capture_mode"]),
                         (18300, "EUR", "automatic"))
        self.assertEqual(sent["merchant_order_data"], {"reference": "EM-1"})
        self.assertEqual(made["state"], "pending")

    def test_an_unknown_state_is_an_error_not_a_guess(self):
        with self.assertRaises(svc.revolut.RevolutError):
            self.call({**self.ANSWER, "state": "maybe"}, lambda: svc.revolut.get_order("abc"))

    def test_the_sandbox_is_the_default_and_plain_http_is_refused(self):
        self.assertIn("sandbox", svc.revolut.BASE_URL)
        with unittest.mock.patch.object(svc.revolut, "BASE_URL", "http://merchant.revolut.com"):
            with self.assertRaises(svc.revolut.RevolutError):
                self.call(self.ANSWER, lambda: svc.revolut.get_order("abc"))


class PhoneForTheCourier(unittest.TestCase):
    def test_international_forms_are_normalised(self):
        for raw in ("+386 40 123-456", "0038640123456", "+386 (40) 123.456",
                    "+386 (0)40 123 456", "00386 (0) 40 123 456"):
            self.assertEqual(svc.normalise_phone(raw), "+38640123456")
        # Italy keeps the zero also from abroad.
        self.assertEqual(svc.normalise_phone("+39 (0)6 1234 5678"), "+390612345678")

    def test_missing_or_local_numbers_are_refused(self):
        for raw in (None, "", "040 123 456", "+0 12", "call me"):
            with self.subTest(raw=raw), self.assertRaises(svc.Invalid):
                svc.normalise_phone(raw)


class StockView(unittest.TestCase):
    """What the page is allowed to say about availability."""

    def test_unknown_stock_is_not_zero(self):
        # Nothing ever heard from the ERP: the page must stay silent, never
        # print "0 in stock" and talk a customer out of ordering.
        with svc.connect() as conn:          # nothing remembered from an earlier test
            conn.execute("DELETE FROM stock_seen")
        with unittest.mock.patch.object(
            svc, "erp_on_hand_strict", side_effect=svc.ErpError("down")
        ):
            svc._stock_cache.clear()
            items = svc.stock_view()
        self.assertTrue(items)
        self.assertTrue(all(i["onHand"] is None for i in items))

    def test_a_dead_erp_shows_the_last_quantity_it_gave(self):
        # The owner's rule: when the ERP drops, keep showing what it last said
        # rather than blanking the shop out.
        sku = "CIANO14 40_12"
        svc._stock_cache.clear()
        with unittest.mock.patch.object(svc, "erp_on_hand_strict", return_value=7.0):
            fresh = svc.stock_of(sku)
        self.assertEqual((fresh["onHand"], fresh["stale"]), (7.0, False))

        svc._stock_cache.clear()
        with unittest.mock.patch.object(
            svc, "erp_on_hand_strict", side_effect=svc.ErpError("down")
        ):
            stale = svc.stock_of(sku)
        self.assertEqual(stale["onHand"], 7.0)
        self.assertTrue(stale["stale"])
        self.assertIsNotNone(stale["asOf"])

    def test_quantity_is_read_from_qty_or_quantity(self):
        for field in ("qty", "quantity"):
            with self.subTest(field=field):
                with unittest.mock.patch.object(
                    svc, "erp_call",
                    return_value=[{"sku": "CIANO14 40_12", field: 3}],
                ):
                    self.assertEqual(REAL_ON_HAND("CIANO14 40_12"), 3.0)

    def test_stock_is_cached(self):
        svc._stock_cache.clear()
        with unittest.mock.patch.object(svc, "erp_on_hand_strict", return_value=2.0) as call:
            svc.stock_of("CIANO14 40_12")
            svc.stock_of("CIANO14 40_12")
        self.assertEqual(call.call_count, 1)