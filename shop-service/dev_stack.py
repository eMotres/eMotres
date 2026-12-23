#!/usr/bin/env python3
"""
dev_stack.py — the whole shop, running on this machine, in one command.

    python dev_stack.py

It starts these and tells you where they are:

  * a stand-in Eurosender that answers with a fixed rate,
  * a stand-in ERP that just records what the shop pushes at it,
  * a stand-in Revolut whose payment page says "paid" when it is opened,
  * shop_service itself, pointed at both, on a temporary database.

WHY THE STAND-INS. The real Eurosender needs an API key we do not have yet,
and the real ERP must not receive test orders. Faking them here — and nowhere
in the service — is what lets the whole path be exercised without either
inventing a shipping price in production code or writing junk into the ERP.
Everything between the browser and those two edges is the real thing: the real
VAT rules, the real database, the real outbox, the real order references.

Three things it is NOT:

  * not a test of Eurosender's own pricing (that needs the key),
  * not a test of the ERP's own behaviour (that needs the ERP),
  * not a place to put real customer data.

The packaging fallback below only applies to a priced product that has no
parcel of its own. The 40-series motors have theirs, so the carriage you see
here is quoted from the real weights and the real box.

With `--revolut-sandbox` the Revolut stand-in is replaced by Revolut's real
sandbox (test cards, no money). The key comes from ops/save-revolut-sandbox-key.ps1.

Ctrl-C stops everything.
"""

from __future__ import annotations

import json
import os
import shutil
import signal
import socketserver
import subprocess
import sys
import tempfile
import threading
import time
import urllib.parse
import urllib.request
from email import message_from_bytes, policy
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))

SHOP_PORT = int(os.environ.get("DEV_SHOP_PORT", "8099"))
CARRIER_PORT = int(os.environ.get("DEV_CARRIER_PORT", "8097"))
ERP_PORT = int(os.environ.get("DEV_ERP_PORT", "8098"))
VIES_PORT = int(os.environ.get("DEV_VIES_PORT", "8096"))
REVOLUT_PORT = int(os.environ.get("DEV_REVOLUT_PORT", "8095"))
MAIL_PORT = int(os.environ.get("DEV_MAIL_PORT", "8094"))

# A fallback parcel for a priced product that has none. Both 40-series motors
# now carry their own (bare weight + 20 g, the owner's rule of 2026-12-21), so
# this normally fills nothing and the stack runs on the real parcels.
TEST_PACKAGING = {
    "weightKg": 1.0,
    "lengthMm": 200,
    "widthMm": 150,
    "heightMm": 120,
}

# What the stand-in carrier answers: €12.00 net, €14.64 gross.
CARRIER_RATE = {
    "options": {
        "serviceTypes": [
            {
                "name": "selection",
                "courierId": 1,
                "edt": "3",
                "minPickupDate": "2026-12-22",
                "price": {"original": {"currencyCode": "EUR", "net": 12.0, "gross": 14.64}},
            },
            {
                "name": "express",
                "courierId": 2,
                "edt": "1",
                "minPickupDate": "2026-12-22",
                "price": {"original": {"currencyCode": "EUR", "net": 26.0, "gross": 31.72}},
            },
        ]
    }
}

RECEIVED: list[dict] = []

# Payment pages the stand-in Revolut has open, by order id. Opening
# /checkout/<id> in a browser "pays" it; no card and no money is involved.
PAYMENTS: dict[str, dict] = {}

# What the stand-in VIES says. Anything else is "not valid", which is also what
# the real service says about an invented number. Using the real VIES for an
# acceptance run would mean sending somebody else's VAT number to the
# Commission every time the suite runs.
VIES_KNOWN = {
    ("SI", "22399933"): {"name": "MOTRES D.O.O.", "address": "KOTNIKOVA ULICA 34, 1000 LJUBLJANA"},
    ("DE", "123456789"): {"name": "EXAMPLE GMBH", "address": "TESTSTRASSE 1, 10115 BERLIN"},
    ("AT", "U12345678"): {"name": "BEISPIEL GMBH", "address": "TESTGASSE 1, 1010 WIEN"},
}


# What the ERP stand-in says is on the shelf. Override from the shell to see
# the product page with and without a stock line:
#   DEV_STOCK="CIANO14 40_12=4,CIANO14 40_20=0" python dev_stack.py
DEV_STOCK = {
    sku.strip(): float(qty)
    for sku, _, qty in (
        part.partition("=")
        for part in os.environ.get("DEV_STOCK", "CIANO14 40_12=50,CIANO14 40_20=50").split(",")
        if part.strip()
    )
}


class Stub(BaseHTTPRequestHandler):
    """One handler for both stand-ins; `role` says which it is."""

    role = "carrier"

    def log_message(self, fmt: str, *args) -> None:  # noqa: A003
        print(f"  [{self.role}] {fmt % args}")

    def _json(self, code: int, body: dict) -> None:
        raw = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_POST(self) -> None:  # noqa: N802
        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(length) if length else b"{}"
        try:
            payload = json.loads(body)
        except ValueError:
            payload = {"unparsed": body[:200].decode("utf-8", "replace")}

        if self.role == "revolut":
            parts = [p for p in self.path.split("/") if p]
            if self.headers.get("Authorization") != "Bearer development-stand-in":
                self._json(401, {"message": "bad key"})
            elif parts == ["api", "orders"]:
                oid = f"dev-{len(PAYMENTS) + 1:04d}"
                PAYMENTS[oid] = {
                    **payload, "id": oid, "type": "payment", "state": "pending",
                    "checkout_url": f"http://127.0.0.1:{REVOLUT_PORT}/checkout/{oid}",
                }
                self._json(201, PAYMENTS[oid])
            elif len(parts) == 4 and parts[3] == "cancel" and parts[2] in PAYMENTS:
                PAYMENTS[parts[2]]["state"] = "cancelled"
                self._json(200, PAYMENTS[parts[2]])
            else:
                self._json(404, {"message": "not here"})
            return

        if self.role == "carrier":
            if not self.headers.get("x-api-key"):
                # The real one rejects this too; better to notice here.
                self._json(401, {"error": "x-api-key missing"})
                return
            for pkg in (payload.get("parcels") or {}).get("packages") or []:
                print(
                    f"  >>> carrier asked for {pkg.get('quantity')} x "
                    f"{pkg.get('length')}x{pkg.get('width')}x{pkg.get('height')} cm, "
                    f"{pkg.get('weight')} kg, value EUR {pkg.get('value')}"
                )
            self._json(200, CARRIER_RATE)
            return

        RECEIVED.append(payload)
        ref = payload.get("reference", "?")
        print(f"\n  >>> ERP received order {ref}: {payload.get('grossDisplay', '')}")
        self._json(201, {"id": f"ERP-{len(RECEIVED):04d}"})

    def do_GET(self) -> None:  # noqa: N802
        if self.role == "revolut":
            order = PAYMENTS.get(self.path.rstrip("/").rsplit("/", 1)[-1])
            if order is None:
                self._json(404, {"message": "not here"})
            elif self.path.startswith("/checkout/"):
                if order["state"] == "pending":
                    order["state"] = "completed"
                self.send_response(302)
                self.send_header("Location", order["redirect_url"])
                self.send_header("Content-Length", "0")
                self.end_headers()
            else:
                self._json(200, order)
            return
        if self.role == "vies":
            # /ms/{MS}/vat/{NUM}, the shape the real REST API answers in.
            parts = [p for p in self.path.split("/") if p]
            ms, number = (parts[-3], parts[-1]) if len(parts) >= 3 else ("", "")
            known = VIES_KNOWN.get((ms.upper(), number.upper()))
            print(f"  >>> VIES asked about {ms}{number} -> {'valid' if known else 'invalid'}")
            self._json(200, {
                "countryCode": ms.upper(), "vatNumber": number,
                "isValid": bool(known), "userError": "VALID" if known else "INVALID",
                "name": (known or {}).get("name", ""),
                "address": (known or {}).get("address", ""),
            })
            return
        if self.role == "erp" and self.path.startswith("/received"):
            self._json(200, {"count": len(RECEIVED), "orders": RECEIVED})
            return
        if self.role == "erp" and self.path.startswith("/mails"):
            self._json(200, {"mails": MAILS})
            return
        if self.role == "erp" and self.path.startswith("/order-documents"):
            # The contract agreed with the ERP session on 2026-12-23. A person's
            # clicks there are played by GET /press/<proforma|pay|invoice>/<ref>.
            query = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            self._json(200, [{"reference": r, **PAPERS.get(r, {"proforma": None, "invoices": []})}
                             for r in query.get("reference", [])
                             if r in {o.get("reference") for o in RECEIVED}])
            return
        if self.role == "erp" and self.path.startswith("/press/"):
            _, _, what, ref = self.path.split("/")
            order = next(o for o in RECEIVED if o.get("reference") == ref)
            papers = PAPERS.setdefault(ref, {"proforma": None, "invoices": []})
            fact = {"issuedAt": "2027-01-11T09:00:00+00:00", "grossCents": order["grossCents"],
                    "currency": "EUR"}
            if what == "proforma":
                papers["proforma"] = {"id": f"pi-{ref}", "number": "PI-TEST-1",
                                      "validUntil": "2027-01-25", "paidAt": None, **fact}
            elif what == "pay":
                papers["proforma"]["paidAt"] = "2027-01-12T00:00:00+00:00"
            else:
                papers["invoices"].append({"id": f"inv-{ref}", "number": "INV-TEST-1",
                                           "kind": "commercial", "cancelled": False, **fact})
            self._json(200, papers)
            return
        if self.role == "erp" and self.path.startswith("/documents/"):
            body = b"%PDF-1.4 stand-in " + self.path.encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/pdf")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if self.role == "erp" and self.path.startswith("/shipments"):
            # The contract asked of the ERP on 2026-12-22. DEV_SHIPMENT picks
            # the state every order's parcel is in; empty means none yet.
            query = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            known = {o.get("reference") for o in RECEIVED}
            state = os.environ.get("DEV_SHIPMENT", "")
            parcel = {
                "id": 1, "carrier": "DPD", "service": "regular_plus",
                "trackingNo": "TEST0001", "trackingUrl": "https://example.com/?track=TEST0001",
                "status": state, "handedOverAt": "2026-12-28T10:00:00+00:00",
                "deliveredAt": "2026-12-30T10:00:00+00:00" if state == "delivered" else None,
            }
            self._json(200, [
                {"reference": r, "shipments": [parcel] if state else []}
                for r in query.get("reference", []) if r in known
            ])
            return
        if self.role == "erp" and self.path.startswith("/inventory/on-hand"):
            # Same shape as the real ERP's shop module: [{"sku", "qty"}], and
            # an unknown sku is simply absent. DEV_STOCK lets a run show the
            # page both ways — empty shelf and goods in stock.
            query = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            rows = [
                {"sku": sku, "qty": float(DEV_STOCK.get(sku, 0))}
                for sku in query.get("sku", [])
                if sku in DEV_STOCK
            ]
            self._json(200, rows)
            return
        self._json(404, {"error": "not here"})


MAILS: list[dict] = []
PAPERS: dict[str, dict] = {}     # what a person has "issued" in the ERP, by reference


class MailSink(socketserver.StreamRequestHandler):
    """Takes every mail the shop sends and shows it at the ERP stand-in's /mails."""

    def handle(self) -> None:
        def say(line: str) -> None:
            self.wfile.write(line.encode() + b"\r\n")

        say("220 dev mail sink")
        while line := self.rfile.readline():
            verb = line[:4].upper()
            if verb == b"DATA":
                say("354 go on")
                raw = b""
                while (part := self.rfile.readline()) not in (b".\r\n", b""):
                    raw += part
                msg = message_from_bytes(raw, policy=policy.default)
                MAILS.append({"to": msg["To"], "subject": msg["Subject"],
                              "text": msg.get_body(("plain",)).get_content(),
                              "files": [a.get_filename() for a in msg.iter_attachments()]})
                print(f"  >>> mail to {msg['To']}: {msg['Subject']}")
            elif verb == b"QUIT":
                say("221 bye")
                return
            say("250 ok")


def serve(port: int, role: str) -> ThreadingHTTPServer:
    handler = type(f"Stub_{role}", (Stub,), {"role": role})
    httpd = ThreadingHTTPServer(("127.0.0.1", port), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def build_catalogue(path: str) -> int:
    """Copy the real catalogue, filling in the parcel nobody has measured."""
    with open(os.path.join(HERE, "catalogue.json"), encoding="utf-8") as fh:
        data = json.load(fh)
    items = data["items"] if isinstance(data, dict) else data
    filled = 0
    for item in items:
        if item.get("priceNetEur") is not None and not item.get("packaging"):
            item["packaging"] = dict(TEST_PACKAGING)
            filled += 1
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=1)
    return filled


def revolut_sandbox_key() -> str:
    """The key saved by ops/save-revolut-sandbox-key.ps1. Never printed."""
    script = (
        "$ErrorActionPreference='Stop';"
        "$s=ConvertTo-SecureString (Get-Content (Join-Path $env:LOCALAPPDATA"
        " 'MOTRES\\secrets\\revolut_sandbox.dpapi') -Raw);"
        "$p=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($s);"
        "try{[Console]::Write([Runtime.InteropServices.Marshal]::PtrToStringBSTR($p))}"
        "finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p)}"
    )
    done = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", script],
                          capture_output=True, text=True, timeout=30)
    if done.returncode or not done.stdout.strip():
        raise SystemExit("no Revolut sandbox key: run ops/save-revolut-sandbox-key.ps1 first")
    return done.stdout.strip()


def wait_for_health(url: str, timeout: float = 20.0) -> bool:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=2) as resp:
                if resp.status == 200:
                    return True
        except Exception:
            time.sleep(0.3)
    return False


def main() -> int:
    workdir = tempfile.mkdtemp(prefix="motres-shop-dev-")
    catalogue_path = os.path.join(workdir, "catalogue.json")
    filled = build_catalogue(catalogue_path)

    print("== MOTRES shop, development stack ============================")
    print(f"  workdir        {workdir}")
    print(
        "  parcels        all real (from src/lib/products.ts)"
        if filled == 0
        else f"  parcels        {filled} product(s) got a FALLBACK parcel - not real measurements"
    )

    carrier = serve(CARRIER_PORT, "carrier")
    erp = serve(ERP_PORT, "erp")
    vies = serve(VIES_PORT, "vies")
    cards = serve(REVOLUT_PORT, "revolut")
    socketserver.ThreadingTCPServer.allow_reuse_address = os.name != "nt"  # restart at once
    mail = socketserver.ThreadingTCPServer(("127.0.0.1", MAIL_PORT), MailSink)
    mail.daemon_threads = True
    threading.Thread(target=mail.serve_forever, daemon=True).start()
    print(f"  mail sink      http://127.0.0.1:{ERP_PORT}/mails  (every mail the shop sends)")
    print(f"  carrier stub   http://127.0.0.1:{CARRIER_PORT}  (stands in for Eurosender)")
    print(f"  ERP stub       http://127.0.0.1:{ERP_PORT}/received  (stands in for the ERP)")
    print(f"  VIES stub      http://127.0.0.1:{VIES_PORT}  (stands in for the Commission)")
    print(f"  Revolut stub   http://127.0.0.1:{REVOLUT_PORT}  (stands in for card payments)")

    env = {
        **os.environ,
        "PORT": str(SHOP_PORT),
        "SHOP_DB_PATH": os.path.join(workdir, "shop.sqlite3"),
        "SHOP_CATALOGUE_PATH": catalogue_path,
        "EUROSENDER_BASE_URL": f"http://127.0.0.1:{CARRIER_PORT}",
        "EUROSENDER_API_KEY": "development-stand-in",
        "ERP_BASE_URL": f"http://127.0.0.1:{ERP_PORT}",
        "VIES_URL": f"http://127.0.0.1:{VIES_PORT}",
        "ERP_TOKEN": "development-stand-in",
        # Both set here, so a real key in the shell can never be used.
        "REVOLUT_BASE_URL": f"http://127.0.0.1:{REVOLUT_PORT}",
        "REVOLUT_SECRET_KEY": "development-stand-in",
        "PAYMENT_INTERVAL": "2",
        "ORDERS_OPEN": os.environ.get("ORDERS_OPEN", "1"),
        "ERP_DOCUMENTS": os.environ.get("ERP_DOCUMENTS", ""),
        "SITE_URL": "http://localhost:3000",
        "SHOP_MAIL_ENABLED": "1", "SMTP_HOST": "127.0.0.1", "SMTP_PORT": str(MAIL_PORT),
        "SMTP_NOAUTH": "1", "SMTP_USER": "", "SMTP_PASS": "",
        "MAIL_FROM": "shop@example.com", "SHOP_MAIL_BCC": "", "SHOP_STAFF_MAIL": "sales@example.com",
        # Push to the ERP quickly so the hand-off is visible while watching.
        "OUTBOX_INTERVAL": "2",
        "SHIPMENT_INTERVAL": "2",
        "ALLOWED_ORIGINS": "http://localhost:3000,http://127.0.0.1:3000",
        "LOG_LEVEL": "INFO",
    }
    if "--revolut-sandbox" in sys.argv:
        env["REVOLUT_BASE_URL"] = "https://sandbox-merchant.revolut.com"
        env["REVOLUT_SECRET_KEY"] = revolut_sandbox_key()
        # Revolut refuses "localhost" and IP addresses as the return address
        # (HTTP 400, seen 2026-12-22). This name also resolves to this machine.
        env["SITE_URL"] = "http://shop.localhost:3000"
        env["ALLOWED_ORIGINS"] += ",http://shop.localhost:3000"
        print("  Revolut        the REAL SANDBOX (test cards), not the stand-in")
    # Make sure a real key in the shell cannot leak into a test booking.
    env.pop("EUROSENDER_PRODUCTION", None)

    shop = subprocess.Popen(
        [sys.executable, os.path.join(HERE, "shop_service.py")],
        env=env,
        cwd=HERE,
    )

    ok = wait_for_health(f"http://127.0.0.1:{SHOP_PORT}/api/shop/health")
    print(f"  shop service   http://127.0.0.1:{SHOP_PORT}/api/shop/health  "
          f"{'up' if ok else 'DID NOT COME UP'}")
    print()
    print("  Now start the site against it, from the repository root:")
    print("    npm run dev")
    print("  (.env.development already points the site at this service and")
    print("   switches the cart on; `next build` does not read that file, so a")
    print("   production build stays off.)")
    print()
    print("  Then: http://localhost:3000/shop/ciano-40-12/ -> add to cart -> checkout.")
    print("  VIES is a stand-in, so an acceptance run never sends somebody")
    print("  else's VAT number to the Commission. These verify:")
    print("    SI22399933 (MOTRES), DE123456789, ATU12345678. Anything else does not.")
    print("  Ctrl-C stops everything.")
    print("=============================================================")

    def stop(*_args) -> None:
        print("\n  stopping...")
        shop.terminate()
        carrier.shutdown()
        erp.shutdown()
        vies.shutdown()
        cards.shutdown()

    signal.signal(signal.SIGINT, lambda *a: stop())
    try:
        shop.wait()
    except KeyboardInterrupt:
        stop()
    finally:
        try:
            shop.wait(timeout=10)
        except Exception:
            shop.kill()
        shutil.rmtree(workdir, ignore_errors=True)
        print(f"  ERP received {len(RECEIVED)} order(s) this session.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
