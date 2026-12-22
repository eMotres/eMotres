#!/usr/bin/env python3
"""
eurosender.py — shipping rates for the shop, from Eurosender's public API.

Built against the official OpenAPI description (version 2025-03.1, read from
https://integrators.eurosender.com on 2026-12-21), not from guesswork:

    POST {base}/v1/quotes        x-api-key header
    body: {shipment: {pickupAddress, deliveryAddress}, parcels: {packages: [...]},
           paymentMethod, currencyCode: "EUR"}
    packages[]: parcelId, quantity, width, height, length (cm, integers),
                weight (kg), content, value (EUR, integer)
    answer: options.serviceTypes[] with name, edt and price.original
            {currencyCode, net, gross}

Two hosts exist — sandbox-api.eurosender.com and api.eurosender.com. The
default is the sandbox: a wrong environment must cost a wrong quote, never a
real booking.

This module only ever QUOTES. Booking, labels, customs papers and tracking
belong to the ERP: an employee checks the packed parcel after payment and books
it there (spec §5). The shop reads the result back — see poll_shipments_once in
shop_service.py.
"""

from __future__ import annotations

import json
import logging
import os
import urllib.error
import urllib.request

log = logging.getLogger("shop.eurosender")

BASE_URL = os.environ.get("EUROSENDER_BASE_URL", "https://sandbox-api.eurosender.com").rstrip("/")
API_KEY = os.environ.get("EUROSENDER_API_KEY", "").strip()
TIMEOUT = float(os.environ.get("EUROSENDER_TIMEOUT", "20"))

# Where we ship from. MOTRES d.o.o., Ljubljana.
PICKUP = {
    "country": os.environ.get("EUROSENDER_PICKUP_COUNTRY", "SI"),
    "zip": os.environ.get("EUROSENDER_PICKUP_ZIP", "1000"),
    "city": os.environ.get("EUROSENDER_PICKUP_CITY", "Ljubljana"),
    "street": os.environ.get("EUROSENDER_PICKUP_STREET", "Kotnikova ulica 34"),
}

PARCEL_CONTENT = os.environ.get("EUROSENDER_CONTENT", "electric motor")

# Above the 1 kg minimum a fractional weight is sent as it is. If a carrier
# turns out to refuse one, set this to 1 and parcels are rounded UP to whole kilograms — the
# owner's instruction of 2026-12-21, and up for the same reason the dimensions
# round up: a parcel declared lighter than it is buys a rate the courier will
# not honour.
ROUND_WEIGHT_UP = os.environ.get("EUROSENDER_ROUND_WEIGHT_UP", "").strip() in (
    "1", "true", "True", "yes",
)


# The smallest parcel Eurosender takes, from its own refusal of 2026-12-22:
# "Minimum required dimensions are 15 cm x 11 cm x 1 cm and weight 1 kg."
# One to four 40-series motors weigh 0.17-0.83 kg, so every such parcel is
# declared at 1 kg (owner, 2026-12-21: round up if it does not pass).
MIN_SIDES_CM = (15, 11, 1)
MIN_WEIGHT_KG = 1.0

# Small motors travel in their retail boxes inside one padded bubble mailer
# (owner, 2026-12-22: one to four motors in one soft pack). How many fit is the
# product's own `packaging.perMailer`. The mailer's own size and weight below
# are allowances, not measurements: 10 mm of bubble wrap and seam on each side,
# 30 g of mailer. Replace them once a packed one has been measured.
MAILER_MARGIN_MM = 10
MAILER_WEIGHT_KG = 0.03


class ShippingUnavailable(RuntimeError):
    """No rate could be obtained. The cart stays unsellable rather than guessing."""


def configured() -> bool:
    return bool(API_KEY)


def _weight(kg: float) -> float:
    """Parcel weight in kilograms, never below the carrier's minimum."""
    value = max(MIN_WEIGHT_KG, float(kg))
    if ROUND_WEIGHT_UP:
        return float(max(1, -(-int(round(value * 1000)) // 1000)))
    return value


def _package(index: int, packaging: dict, quantity: int, value_eur: float) -> dict:
    """
    One package line. Dimensions are centimetres and must be integers, so a
    measured millimetre size is rounded UP — understating a parcel would buy a
    rate the courier will not honour.

    `value_eur` is the value of ONE parcel, not of the line: Eurosender reads
    `value` per parcel and multiplies it by `quantity`. Passing the line total
    here would declare three motors' worth of goods in each of three boxes,
    inflating the insurance and misstating the shipment on a claim.
    """
    def up(mm: float) -> int:
        return max(1, -(-int(round(float(mm))) // 10))

    # Longest side against the longest minimum, whichever way the box lies.
    sides = sorted((up(packaging[k]) for k in ("lengthMm", "widthMm", "heightMm")),
                   reverse=True)
    length, width, height = (max(a, b) for a, b in zip(sides, MIN_SIDES_CM))

    return {
        "parcelId": f"A{index:05d}",
        "quantity": int(quantity),
        "width": width,
        "height": height,
        "length": length,
        "weight": _weight(packaging["weightKg"]),
        "content": PARCEL_CONTENT,
        "value": max(1, int(round(value_eur))),
    }


def build_packages(lines: list[dict]) -> list[dict]:
    """
    Turn priced cart lines into Eurosender packages.

    A product whose packaging has not been measured cannot be shipped-quoted.
    That is raised, not defaulted: inventing a box size would produce a price
    we could not honour.
    """
    boxes = []      # (packaging, quantity, value of one parcel in EUR)
    mailer_units = []
    for line in lines:
        packaging = line.get("packaging")
        if not packaging:
            raise ShippingUnavailable(
                f"{line['sku']}: the packed parcel has not been measured yet"
            )
        missing = [k for k in ("weightKg", "lengthMm", "widthMm", "heightMm")
                   if packaging.get(k) in (None, "")]
        if missing:
            raise ShippingUnavailable(f"{line['sku']}: packaging is missing {', '.join(missing)}")
        quantity = int(line["quantity"])
        # Per-parcel value: the unit price the quote already worked out, or the
        # line divided back down if an older caller did not send one.
        unit_cents = line.get("unitNetCents")
        if not unit_cents:
            unit_cents = line["netCents"] / max(1, quantity)
        if packaging.get("perMailer"):
            mailer_units += [(packaging, unit_cents / 100)] * quantity
        else:
            boxes.append((packaging, quantity, unit_cents / 100))
    boxes += _mailers(mailer_units)
    return [_package(i, *box) for i, box in enumerate(boxes, start=1)]


def _mailers(units: list[tuple[dict, float]]) -> list[tuple[dict, int, float]]:
    """
    Pack motors that ship in bubble mailers, whatever mix of models the cart
    holds, and return them as parcels. Mailers that come out alike are one line
    with a quantity.
    """
    if not units:
        return []
    size = min(int(p["perMailer"]) for p, _ in units)
    parcels: dict[tuple, int] = {}
    for start in range(0, len(units), size):
        group = units[start:start + size]
        length, width, height = _bundle([p for p, _ in group])
        weight = round(sum(float(p["weightKg"]) for p, _ in group) + MAILER_WEIGHT_KG, 3)
        value = round(sum(v for _, v in group), 2)
        key = (length, width, height, weight, value)
        parcels[key] = parcels.get(key, 0) + 1
    return [
        ({"lengthMm": l, "widthMm": w, "heightMm": h, "weightKg": kg}, count, value)
        for (l, w, h, kg, value), count in parcels.items()
    ]


def _bundle(boxes: list[dict]) -> tuple[float, float, float]:
    """
    Outside size of a mailer holding these boxes in one flat layer, two abreast:
    one box, two side by side, then further rows of two. Boxes of different
    sizes are all taken at the largest.
    """
    sides = [sorted((float(b[k]) for k in ("lengthMm", "widthMm", "heightMm")), reverse=True)
             for b in boxes]
    length, width, height = (max(column) for column in zip(*sides))
    abreast = min(2, len(boxes))
    rows = -(-len(boxes) // 2)
    margin = 2 * MAILER_MARGIN_MM
    return rows * length + margin, abreast * width + margin, height + margin


def quote(packages: list[dict], destination: dict) -> list[dict]:
    """
    Ask Eurosender what it costs to send these packages.

    Returns the service options, cheapest first, with prices in integer cents.
    Raises ShippingUnavailable on any failure — a missing rate must stop the
    sale, never fall back to a number we made up.
    """
    if not configured():
        raise ShippingUnavailable("EUROSENDER_API_KEY is not configured")
    if not packages:
        raise ShippingUnavailable("nothing to ship")

    country = str(destination.get("country", "")).strip().upper()
    if len(country) != 2:
        raise ShippingUnavailable("a two-letter destination country is required")

    delivery = {"country": country}
    for field, key in (("zip", "postcode"), ("city", "city"), ("street", "street")):
        value = str(destination.get(key, "") or "").strip()
        if value:
            delivery[field] = value

    body = {
        "shipment": {"pickupAddress": dict(PICKUP), "deliveryAddress": delivery},
        "parcels": {"packages": packages},
        "paymentMethod": os.environ.get("EUROSENDER_PAYMENT_METHOD", "credit"),
        "currencyCode": "EUR",
    }

    req = urllib.request.Request(
        f"{BASE_URL}/v1/quotes", data=json.dumps(body).encode(), method="POST"
    )
    req.add_header("Content-Type", "application/json")
    req.add_header("Accept", "application/json")
    req.add_header("x-api-key", API_KEY)

    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
            data = json.loads(resp.read() or b"{}")
    except urllib.error.HTTPError as exc:
        detail = exc.read()[:400].decode("utf-8", "replace")
        raise ShippingUnavailable(f"Eurosender HTTP {exc.code}: {detail}") from exc
    except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
        raise ShippingUnavailable(f"Eurosender unreachable: {exc}") from exc

    options = []
    for service in (data.get("options", {}) or {}).get("serviceTypes", []) or []:
        price = ((service.get("price") or {}).get("original") or {})
        if (price.get("currencyCode") or "EUR") != "EUR":
            # We sell in euro and settle in euro; a rate in anything else is
            # not comparable without a conversion we are not going to invent.
            continue
        gross, net = price.get("gross"), price.get("net")
        if gross is None:
            continue
        # Parcel-shop variants are often the cheapest and would win the sort,
        # but they need a pick-up point nobody has chosen: we sell delivery to
        # the address the customer typed.
        if (service.get("serviceSubtype") or "door_to_door") != "door_to_door":
            continue
        options.append(
            {
                "service": service.get("name"),
                "courierId": service.get("courierId"),
                "estimatedDays": service.get("edt"),
                "grossCents": int(round(float(gross) * 100)),
                "netCents": int(round(float(net if net is not None else gross) * 100)),
                "minPickupDate": service.get("minPickupDate"),
            }
        )

    if not options:
        raise ShippingUnavailable("Eurosender returned no usable service for this route")

    options.sort(key=lambda o: o["grossCents"])
    for warning in data.get("warnings") or []:
        log.warning("Eurosender warning: %s", warning)
    return options
