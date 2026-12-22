"""
revolut.py: card payments through Revolut's hosted checkout page.

The shop creates a Revolut order for exactly the total it recorded, sends the
customer to Revolut's own page, and then ASKS Revolut what happened. Card data
never reaches this service, and the browser coming back is never taken as proof
of payment: only GET /api/orders/{id} saying "completed" is.

There is no webhook. Revolut offers them, but asking needs no second secret and
no open door, and it is the same way the shop follows parcels in the ERP.

Refunds are not made here. A person makes them in Revolut Business.

API facts from developer.revolut.com, read 2026-12-22 (version 2026-10-06):
  POST /api/orders                 amount in the smallest unit, currency,
                                   merchant_order_data.reference, redirect_url,
                                   expire_pending_after (ISO 8601 duration)
  GET  /api/orders/{id}            state: pending, processing, authorised,
                                   completed, cancelled, failed
  POST /api/orders/{id}/cancel     only while pending or authorised
"""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.parse
import urllib.request

# The sandbox by default: a forgotten setting must never charge a real card.
BASE_URL = os.environ.get("REVOLUT_BASE_URL", "https://sandbox-merchant.revolut.com").rstrip("/")
SECRET_KEY = os.environ.get("REVOLUT_SECRET_KEY", "").strip()
API_VERSION = os.environ.get("REVOLUT_API_VERSION", "2026-10-06")
TIMEOUT = float(os.environ.get("REVOLUT_TIMEOUT", "20"))
# How long one payment page stays open. After that the customer starts a new one.
EXPIRE_AFTER = os.environ.get("REVOLUT_EXPIRE_AFTER", "PT24H")

OPEN_STATES = ("pending", "processing", "authorised")
CLOSED_STATES = ("completed", "cancelled", "failed")


class RevolutError(RuntimeError):
    """Revolut could not be asked, or refused. Says nothing about the payment."""


def configured() -> bool:
    return bool(SECRET_KEY)


def environment() -> str:
    """"live" only for Revolut's production host; anything else is not money."""
    host = urllib.parse.urlparse(BASE_URL).hostname
    return "live" if host == "merchant.revolut.com" else "sandbox"


def _call(method: str, path: str, payload: dict | None = None) -> dict:
    if not configured():
        raise RevolutError("REVOLUT_SECRET_KEY is not set")
    host = urllib.parse.urlparse(BASE_URL)
    if host.scheme != "https" and host.hostname not in ("127.0.0.1", "localhost"):
        raise RevolutError("REVOLUT_BASE_URL must be https")
    req = urllib.request.Request(
        f"{BASE_URL}{path}",
        data=json.dumps(payload).encode() if payload is not None else None,
        method=method,
        headers={
            "Authorization": f"Bearer {SECRET_KEY}",
            "Revolut-Api-Version": API_VERSION,
            "Accept": "application/json",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
            raw = resp.read()
    except urllib.error.HTTPError as exc:
        detail = exc.read()[:300].decode("utf-8", "replace")
        raise RevolutError(f"{method} {path} -> HTTP {exc.code}: {detail}") from exc
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise RevolutError(f"{method} {path} -> {exc}") from exc
    try:
        body = json.loads(raw) if raw else {}
    except ValueError as exc:
        raise RevolutError(f"{method} {path} -> response is not JSON") from exc
    if not isinstance(body, dict):
        raise RevolutError(f"{method} {path} -> unexpected response")
    return body


def _view(body: dict) -> dict:
    """The few fields the shop uses, checked, whatever else Revolut sends."""
    state = str(body.get("state") or "").lower()
    if not body.get("id") or state not in OPEN_STATES + CLOSED_STATES:
        raise RevolutError(f"order {body.get('id')!r} came back in state {state!r}")
    return {
        "id": str(body["id"]),
        "state": state,
        "amountCents": body.get("amount"),
        "currency": str(body.get("currency") or "").upper(),
        "reference": (body.get("merchant_order_data") or {}).get("reference"),
        "checkoutUrl": body.get("checkout_url"),
    }


def create_order(reference: str, amount_cents: int, currency: str,
                 email: str, redirect_url: str) -> dict:
    view = _view(_call("POST", "/api/orders", {
        "amount": amount_cents,
        "currency": currency,
        "description": f"eMotres order {reference}",
        "capture_mode": "automatic",
        "expire_pending_after": EXPIRE_AFTER,
        "merchant_order_data": {"reference": reference},
        "customer": {"email": email},
        "redirect_url": redirect_url,
    }))
    url = str(view["checkoutUrl"] or "")
    if not url.startswith(("https://", "http://127.0.0.1:", "http://localhost:")):
        raise RevolutError("the new order has no usable checkout_url")
    return view


def get_order(order_id: str) -> dict:
    return _view(_call("GET", f"/api/orders/{urllib.parse.quote(order_id, safe='')}"))


def cancel_order(order_id: str) -> None:
    _call("POST", f"/api/orders/{urllib.parse.quote(order_id, safe='')}/cancel")
