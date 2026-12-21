"""
VAT-number validation against the European Commission's VIES service.

Why this module exists: a reverse charge is the shop giving up 22 % of the
invoice because the buyer says it is a VAT-registered business elsewhere in the
EU. If the browser could assert that, anyone could buy VAT-free by editing a
request, and MOTRES — not the buyer — would owe the tax afterwards. So the
claim is checked here, server-side, against the authority that issues it.

VIES REST API, confirmed live on 2026-12-21:

    GET https://ec.europa.eu/taxation_customs/vies/rest-api/ms/{MS}/vat/{NUM}
    -> {"isValid": false, "userError": "INVALID", "name": "---", ...}

Three outcomes, never two:

    valid       VIES says the number is registered.
    invalid     VIES says it is not.
    unverified  we could not ask (timeout, member state down, malformed id).

`unverified` is deliberately NOT treated as valid. A sale that was wrongly
exempted is a tax liability; a sale that wrongly charged VAT is a credit note.
Only one of those is recoverable, so the doubt resolves towards charging.
"""

from __future__ import annotations

import json
import logging
import os
import re
import urllib.error
import urllib.request

log = logging.getLogger("shop.vies")

VIES_URL = os.environ.get(
    "VIES_URL", "https://ec.europa.eu/taxation_customs/vies/rest-api"
)
VIES_TIMEOUT = float(os.environ.get("VIES_TIMEOUT", "12"))

# Member states whose numbers VIES answers for. Great Britain is absent on
# purpose: a GB number is not an intra-EU reverse charge any more.
EU_COUNTRIES = {
    "AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR",
    "HR", "HU", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PL", "PT", "RO",
    "SE", "SI", "SK",
}

# Greece files its numbers under EL, not its ISO country code GR.
_VIES_PREFIX = {"GR": "EL"}

_CLEAN_RE = re.compile(r"[^A-Z0-9]")


def split_vat_id(raw: str) -> tuple[str, str] | None:
    """
    'SI 1234 5678' -> ('SI', '12345678'). None when it cannot be a VAT id.

    The country is taken from the number itself, not from the delivery
    address: the two disagreeing is exactly the case the caller must see.
    """
    cleaned = _CLEAN_RE.sub("", (raw or "").upper())
    if len(cleaned) < 4:
        return None
    prefix, number = cleaned[:2], cleaned[2:]
    if prefix == "EL":
        prefix = "GR"
    if prefix not in EU_COUNTRIES or not number:
        return None
    return prefix, number


def check(raw_vat_id: str) -> dict:
    """
    Ask VIES about one VAT id.

    Returns {"status": valid|invalid|unverified, "country", "number",
             "name", "address", "detail"}. Never raises: an unreachable VIES
    is an answer ('unverified'), not an exception that would stop a quote.
    """
    parts = split_vat_id(raw_vat_id)
    if parts is None:
        return {
            "status": "invalid",
            "country": None,
            "number": None,
            "name": None,
            "address": None,
            "detail": "not a recognisable EU VAT number",
        }

    country, number = parts
    ms = _VIES_PREFIX.get(country, country)
    url = f"{VIES_URL.rstrip('/')}/ms/{ms}/vat/{number}"

    req = urllib.request.Request(url, headers={"Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=VIES_TIMEOUT) as resp:
            body = json.loads(resp.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
        log.warning("VIES unreachable for %s%s: %s", country, number, exc)
        return {
            "status": "unverified",
            "country": country,
            "number": number,
            "name": None,
            "address": None,
            "detail": f"VIES could not be reached: {exc}",
        }

    user_error = str(body.get("userError", "")).upper()
    is_valid = body.get("isValid") is True

    if is_valid:
        status = "valid"
    elif user_error in ("INVALID", "INVALID_INPUT"):
        status = "invalid"
    else:
        # MS_UNAVAILABLE, SERVICE_UNAVAILABLE, TIMEOUT, MS_MAX_CONCURRENT_REQ…
        # VIES answered, but not about this number.
        status = "unverified"

    name = body.get("name")
    address = body.get("address")
    return {
        "status": status,
        "country": country,
        "number": number,
        # VIES fills these with '---' when it has nothing to say.
        "name": None if name in (None, "---", "") else name,
        "address": None if address in (None, "---", "") else address,
        "detail": user_error or ("valid" if is_valid else "no detail"),
    }
