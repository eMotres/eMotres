#!/usr/bin/env python3
"""
shop_service.py — the server side of the emotres.com shop.

emotres.com is a static Next.js export with no server of its own, so every
decision that must not be taken in the browser is taken here: what a thing
costs, what VAT applies, whether we can ship it, and what the order says.
The page may display a price; it never computes the one that gets charged.

Python standard library only — no pip dependencies, same as forms-service.
State lives in one SQLite file: orders, their lines, and an outbox of events
to push into the ERP. See README.md for install and shop.env.example for
configuration.

Shop spec v1 (14 Dec 2026), steps 2, 3 and 6 of
reports/shop-implementation-plan-2026-12-21.md.
"""

from __future__ import annotations

import hmac
import json
import logging
import os
import re
import sqlite3
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from datetime import date, datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import documents
import eurosender
import mailer
import revolut
import vies

# --------------------------------------------------------------------------
# Configuration (all from environment — see shop.env.example)
# --------------------------------------------------------------------------

PORT = int(os.environ.get("PORT", "8096"))

_default_origins = "https://emotres.com,https://www.emotres.com,http://localhost:3000"
ALLOWED_ORIGINS = {
    o.strip()
    for o in os.environ.get("ALLOWED_ORIGINS", _default_origins).split(",")
    if o.strip()
}

MAX_BODY_BYTES = 64_000
MAX_LINES = 20
MAX_QTY_PER_LINE = 50

DB_PATH = os.environ.get("SHOP_DB_PATH", "/srv/motres/shop/shop.sqlite3")
CATALOGUE_PATH = os.environ.get("SHOP_CATALOGUE_PATH", "/opt/motres/shop/catalogue.json")

TERMS_PATH = os.environ.get("SHOP_TERMS_PATH", os.path.join(
    os.path.dirname(os.path.abspath(__file__)), "terms.json"))
TERMS_VERSION = ""  # set by load_terms()

ERP_BASE_URL = os.environ.get("ERP_BASE_URL", "").rstrip("/")
ERP_TOKEN = os.environ.get("ERP_TOKEN", "").strip()
ERP_TIMEOUT = float(os.environ.get("ERP_TIMEOUT", "15"))

# How long a decided VIES answer may be reused. A registration can be
# withdrawn, so this is deliberately short rather than permanent.
VIES_CACHE_TTL = float(os.environ.get("VIES_CACHE_TTL", str(24 * 3600)))

# Seconds between outbox sweeps. The worker also runs right after a write.
OUTBOX_INTERVAL = float(os.environ.get("OUTBOX_INTERVAL", "30"))
# How often to ask the ERP where the parcels are, and for how long after an
# order was placed it is still worth asking.
SHIPMENT_INTERVAL = float(os.environ.get("SHIPMENT_INTERVAL", "300"))
SHIPMENT_WATCH_DAYS = int(os.environ.get("SHIPMENT_WATCH_DAYS", "180"))
# With the backoff below this is about twelve days. Twelve attempts were only
# three and a half hours: an ERP down overnight would have lost the order.
OUTBOX_MAX_ATTEMPTS = int(os.environ.get("OUTBOX_MAX_ATTEMPTS", "400"))
# How often to ask Revolut about payments that are still open.
PAYMENT_INTERVAL = float(os.environ.get("PAYMENT_INTERVAL", "30"))

def _flag(name: str) -> bool:
    return os.environ.get(name, "").strip().lower() in ("1", "true", "yes")


# --- Who may buy (owner, 2026-12-22: companies only) -----------------------
# Off until somebody decides to sell to private persons as well: that brings
# back the consumer law, the EU-wide EUR 10,000 limit and WEEE registration.
SELL_TO_CONSUMERS = _flag("SELL_TO_CONSUMERS")

# A second lock besides the empty shelf. The first motors booked into the ERP
# must not open the shop by themselves: the terms, the carrier's live key and
# the packaging contract have to be ready first.
ORDERS_OPEN = _flag("ORDERS_OPEN")

# EU countries where MOTRES is registered as a packaging producer. Elsewhere in
# the EU it is the producer for a buyer who uses the motor or builds it in, so a
# person confirms such an order. A reseller carries that duty itself
# (Regulation (EU) 2025/40, art. 3(1)(15)).
PACKAGING_COUNTRIES = {
    c.strip().upper() for c in os.environ.get("PACKAGING_COUNTRIES", "SI").split(",") if c.strip()
}

PURPOSES = ("integration", "resale", "own-use")

# Proforma and invoices from the ERP (README, "Paying by bank transfer"). Off:
# the shop prints its own proforma and never hears about a transfer. On: the
# ERP's proforma is the only one, and our confirmation waits for it.
ERP_DOCUMENTS = _flag("ERP_DOCUMENTS")

# Who confirms or declines an order that needs a person.
STAFF_MAIL = os.environ.get("SHOP_STAFF_MAIL", "sales@emotres.com").strip()

# --- Single sign-on with AeroStator ---------------------------------------
# The owner's rule (2026-12-21): a customer who is signed in to aerostator.com
# buys on emotres.com without signing in again. AeroStator is already an
# OAuth 2.1 server (PKCE S256, dynamic registration), so the shop is a client
# of it rather than a second account system.
#
# AEROSTATOR_USERINFO_URL must return the signed-in user for a bearer token.
# It stays unset until the shop is a client of its own (the endpoint answers for
# tokens of other services too) — see README, "Single sign-on". While unset, sign-in is simply unavailable and checkout
# falls back to the guest flow; it never silently trusts a token.
AEROSTATOR_ISSUER = os.environ.get("AEROSTATOR_ISSUER", "https://aerostator.com").rstrip("/")
AEROSTATOR_USERINFO_URL = os.environ.get("AEROSTATOR_USERINFO_URL", "").strip()
AEROSTATOR_CLIENT_ID = os.environ.get("AEROSTATOR_CLIENT_ID", "").strip()

log = logging.getLogger("shop")

# --------------------------------------------------------------------------
# VAT — mirrors src/lib/pricing.ts. Keep the two in step; the tests on both
# sides use the same cases so a divergence shows up as a failure, not as a
# wrong invoice.
# --------------------------------------------------------------------------

SI_STANDARD_VAT_BP = 2200  # basis points

EU_COUNTRIES = {
    "AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR",
    "HR", "HU", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PL", "PT", "RO",
    "SE", "SI", "SK",
}

# Union OSS. False until the registration and its start date are confirmed.
OSS_ACTIVE = os.environ.get("OSS_ACTIVE", "").strip() in ("1", "true", "True", "yes")

# Destination standard rates in basis points, e.g. "DE=1900,AT=2000".
# Intentionally empty by default: these are filled from the European
# Commission's published list on the day OSS starts, never from memory. An
# unknown country resolves to a manual review rather than to a guess.
def _parse_rates(raw: str) -> dict[str, int]:
    rates: dict[str, int] = {}
    for part in raw.split(","):
        part = part.strip()
        if not part:
            continue
        country, _, value = part.partition("=")
        country = country.strip().upper()
        if country in EU_COUNTRIES and value.strip().isdigit():
            rates[country] = int(value.strip())
        else:
            log.warning("ignoring malformed OSS rate %r", part)
    return rates


DESTINATION_RATES_BP = _parse_rates(os.environ.get("OSS_DESTINATION_RATES", ""))


def resolve_vat(country: str, customer_type: str, vat_id_validated: bool | None) -> dict:
    """Decide the VAT treatment of one order. See pricing.ts for the rules."""
    country = (country or "").upper()

    if country == "SI":
        return {
            "rateBp": SI_STANDARD_VAT_BP,
            "kind": "domestic",
            "reason": "Delivery within Slovenia — standard 22 % rate.",
        }

    if country not in EU_COUNTRIES:
        return {
            "rateBp": 0,
            "kind": "export",
            "reason": "Delivery outside the EU — exempt once proof of exit is on file.",
            "requiresProofOfExport": True,
            "requiresManualReview": True,
        }

    if customer_type == "business" and vat_id_validated is True:
        return {
            "rateBp": 0,
            "kind": "eu-business-reverse-charge",
            "reason": f"Intra-EU supply to a VIES-validated business in {country} — reverse charge.",
        }

    if not OSS_ACTIVE:
        return {
            "rateBp": SI_STANDARD_VAT_BP,
            "kind": "eu-consumer-origin",
            "reason": f"Delivery to {country} under the €10,000 threshold — Slovenian 22 % applies.",
        }

    rate = DESTINATION_RATES_BP.get(country)
    if rate is None:
        return {
            "rateBp": None,
            "kind": "manual",
            "reason": f"OSS is active but no rate is configured for {country}.",
            "requiresManualReview": True,
        }

    return {
        "rateBp": rate,
        "kind": "eu-consumer-destination",
        "reason": f"OSS — standard rate of the destination country {country}.",
    }


# Directive 2006/112/EC art. 59c: Slovenian VAT applies to consumers in other
# member states only while MOTRES's sales to all of them together stay within
# EUR 10,000 net, in this calendar year and in the last one. It is one limit
# for the whole company, so sales made outside the shop have to be told to it.
EU_CONSUMER_LIMIT_CENTS = 1_000_000
EU_CONSUMER_ELSEWHERE_CENTS = round(
    float(os.environ.get("EU_CONSUMER_SALES_ELSEWHERE_EUR", "0") or 0) * 100)


def eu_consumer_sales_cents(conn: sqlite3.Connection) -> int:
    """This year's net sales, carriage included, to consumers in other member
    states: the shop's own orders plus what was sold elsewhere."""
    own = conn.execute(
        "SELECT COALESCE(SUM(net_cents), 0) AS n FROM orders"
        " WHERE json_extract(vat_treatment, '$.kind') = 'eu-consumer-origin'"
        " AND status NOT IN ('withdrawn', 'cancelled') AND created_at >= ?",
        (f"{datetime.now(timezone.utc).year}-01-01",),
    ).fetchone()["n"]
    return own + EU_CONSUMER_ELSEWHERE_CENTS


def round_cents(value: float) -> int:
    """Round half away from zero, the rule invoices use."""
    return -int(-value + 0.5) if value < 0 else int(value + 0.5)


def vat_of(net_cents: int, rate_bp: int) -> int:
    return round_cents(net_cents * rate_bp / 10_000)


def format_eur(cents: int) -> str:
    sign = "-" if cents < 0 else ""
    a = abs(cents)
    return f"{sign}€{a // 100}.{a % 100:02d}"


# --------------------------------------------------------------------------
# Catalogue — generated from the site's products.ts, never parsed from HTML.
# Regenerate with: node --experimental-strip-types scripts/export-catalogue.ts
# --------------------------------------------------------------------------


class Catalogue:
    def __init__(self, path: str) -> None:
        self.path = path
        self._lock = threading.Lock()
        self._items: dict[str, dict] = {}
        self._mtime = 0.0
        self.reload()

    def reload(self) -> None:
        try:
            stat = os.stat(self.path)
        except OSError as exc:
            log.error("catalogue %s unreadable: %s", self.path, exc)
            return
        if stat.st_mtime == self._mtime:
            return
        try:
            with open(self.path, encoding="utf-8") as fh:
                data = json.load(fh)
        except (OSError, ValueError) as exc:
            log.error("catalogue %s is not valid JSON: %s", self.path, exc)
            return
        items = {i["sku"]: i for i in data.get("items", []) if i.get("sku")}
        with self._lock:
            self._items = items
            self._mtime = stat.st_mtime
        log.info("catalogue loaded: %d item(s)", len(items))

    def get(self, sku: str) -> dict | None:
        with self._lock:
            return self._items.get(sku)

    def all(self) -> list[dict]:
        with self._lock:
            return list(self._items.values())


CATALOGUE = None  # set in main()


# --------------------------------------------------------------------------
# Storage
# --------------------------------------------------------------------------

SCHEMA = """
CREATE TABLE IF NOT EXISTS orders (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    reference     TEXT NOT NULL UNIQUE,
    access_token  TEXT NOT NULL,
    request_id    TEXT NOT NULL UNIQUE,   -- idempotency key from the browser
    status        TEXT NOT NULL,
    currency      TEXT NOT NULL DEFAULT 'EUR',
    customer      TEXT NOT NULL,          -- JSON
    vat_treatment TEXT NOT NULL,          -- JSON, the reason is kept on the order
    net_cents     INTEGER NOT NULL,
    vat_cents     INTEGER NOT NULL,
    gross_cents   INTEGER NOT NULL,
    -- Carriage is not a product, so it is not a line; but it IS part of the
    -- total, and an order whose lines do not add up to its total is an order
    -- somebody will query. Kept here so the page and the invoice agree.
    shipping_service   TEXT,
    shipping_net_cents INTEGER NOT NULL DEFAULT 0,
    shipping_vat_cents INTEGER NOT NULL DEFAULT 0,
    erp_order_id  TEXT,
    -- An order a person has to confirm first: the key in the mail to sales, the
    -- ERP hand-off that waits with it. confirmed_at: when our confirmation was
    -- mailed. The contract is made by that mail (Terms, section 5), so nobody
    -- pays and no deadline runs before it, for any company's order.
    staff_key     TEXT,
    held_payload  TEXT,
    confirmed_at  TEXT,
    terms_version TEXT,                   -- what the buyer accepted
    created_at    TEXT NOT NULL,
    updated_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS order_lines (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id     INTEGER NOT NULL REFERENCES orders(id),
    sku          TEXT NOT NULL,
    title        TEXT NOT NULL,
    quantity     INTEGER NOT NULL,
    unit_net_cents INTEGER NOT NULL,
    net_cents    INTEGER NOT NULL,
    vat_cents    INTEGER NOT NULL,
    gross_cents  INTEGER NOT NULL
);

-- Everything that has to reach the ERP goes through here, so a temporary ERP
-- outage delays the hand-off instead of losing it (spec §6).
CREATE TABLE IF NOT EXISTS outbox (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    event_key    TEXT NOT NULL UNIQUE,    -- same key twice = same event, once
    order_id     INTEGER NOT NULL REFERENCES orders(id),
    kind         TEXT NOT NULL,
    payload      TEXT NOT NULL,
    attempts     INTEGER NOT NULL DEFAULT 0,
    next_try_at  REAL NOT NULL,
    last_error   TEXT,
    done_at      TEXT
);

CREATE INDEX IF NOT EXISTS outbox_pending ON outbox(done_at, next_try_at);

-- What the ERP says about the parcels of an order. The ERP books and tracks
-- them; this is a copy, so the customer's page works while the ERP is down.
CREATE TABLE IF NOT EXISTS order_shipments (
    order_id       INTEGER NOT NULL REFERENCES orders(id),
    erp_id         TEXT NOT NULL,
    carrier        TEXT,
    service        TEXT,
    tracking_no    TEXT,
    tracking_url   TEXT,
    status         TEXT NOT NULL,
    handed_over_at TEXT,
    delivered_at   TEXT,
    updated_at     TEXT NOT NULL,
    PRIMARY KEY (order_id, erp_id)
);

-- Proforma, invoices and credit notes the ERP has issued for an order. A copy of
-- the facts, never of the PDF: that is fetched from the ERP when it is needed.
CREATE TABLE IF NOT EXISTS order_documents (
    order_id    INTEGER NOT NULL REFERENCES orders(id),
    erp_id      TEXT NOT NULL,
    kind        TEXT NOT NULL,            -- proforma, or one of ERP_PAPERS
    number      TEXT NOT NULL,
    issued_at   TEXT,
    valid_until TEXT,
    gross_cents INTEGER NOT NULL,
    cancelled   INTEGER NOT NULL DEFAULT 0,
    paid_at     TEXT,                     -- proforma only: the transfer arrived
    mailed_at   TEXT,
    PRIMARY KEY (order_id, erp_id)
);

-- One row per payment page opened at the provider. Closed ones stay: they are
-- the record of what was tried, and of what was paid.
CREATE TABLE IF NOT EXISTS payments (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id     INTEGER NOT NULL REFERENCES orders(id),
    provider     TEXT NOT NULL,
    provider_id  TEXT NOT NULL UNIQUE,
    checkout_url TEXT NOT NULL,
    state        TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    currency     TEXT NOT NULL,
    created_at   TEXT NOT NULL,
    checked_at   REAL NOT NULL,
    paid_at      TEXT
);

-- The last thing the ERP said about stock, per SKU. When the ERP is down the
-- shop shows this instead of falling silent (owner, 2026-12-21: "если ERP
-- отпала, показываться должны последние значения перед соединением"). Kept in
-- the database rather than in memory so a restart does not lose it either.
CREATE TABLE IF NOT EXISTS stock_seen (
    sku        TEXT PRIMARY KEY,
    qty        REAL NOT NULL,
    fetched_at REAL NOT NULL
);

-- A withdrawal from the contract (ZVPot-1 art. 134, the EU 14-day right).
-- Kept as its own record rather than only a status on the order, because the
-- law wants the consumer told back exactly WHAT they submitted and WHEN
-- (art. 138.a(4)) — so the submitted text and timestamp have to survive
-- verbatim, not be reconstructed later from an order that has moved on.
-- An order can have more than one: without the order link a declaration may
-- come from somebody else, and the buyer's own has to be kept as well.
CREATE TABLE IF NOT EXISTS withdrawals (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id     INTEGER NOT NULL REFERENCES orders(id),
    name         TEXT NOT NULL,
    email        TEXT NOT NULL,
    note         TEXT,
    statement    TEXT NOT NULL,           -- what the consumer submitted, verbatim
    statutory    INTEGER NOT NULL,        -- 1 = the consumer right, 0 = a business asking
    submitted_at TEXT NOT NULL,           -- date AND time: the law asks for both
    by_order_link INTEGER NOT NULL DEFAULT 1 -- 0 = reference and e-mail only
);

-- Every version of the terms the shop has sold under. A published version does
-- not change, so an order can always be answered with the text it was made under.
CREATE TABLE IF NOT EXISTS terms (
    version TEXT NOT NULL,
    lang    TEXT NOT NULL,
    text    TEXT NOT NULL,
    PRIMARY KEY (version, lang)
);

-- What VIES answered about a VAT id, so a customer editing their cart does not
-- hammer the Commission's service on every keystroke. Only decided answers are
-- stored: an "unverified" is not cached, because the next attempt may succeed.
CREATE TABLE IF NOT EXISTS vies_cache (
    vat_id     TEXT PRIMARY KEY,
    status     TEXT NOT NULL,
    name       TEXT,
    address    TEXT,
    detail     TEXT,
    checked_at REAL NOT NULL
);
"""


def connect() -> sqlite3.Connection:
    os.makedirs(os.path.dirname(DB_PATH) or ".", exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=30)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def init_db() -> None:
    with connect() as conn:
        conn.executescript(SCHEMA)
        # CREATE TABLE IF NOT EXISTS does nothing to a table that already
        # exists, so a database from an earlier version needs the new columns
        # added explicitly.
        have = {row["name"] for row in conn.execute("PRAGMA table_info(orders)")}
        for column, ddl in (
            ("shipping_service", "TEXT"),
            ("shipping_net_cents", "INTEGER NOT NULL DEFAULT 0"),
            ("shipping_vat_cents", "INTEGER NOT NULL DEFAULT 0"),
            ("staff_key", "TEXT"),
            ("held_payload", "TEXT"),
            ("confirmed_at", "TEXT"),
            ("terms_version", "TEXT"),
        ):
            if column not in have:
                conn.execute(f"ALTER TABLE orders ADD COLUMN {column} {ddl}")
                log.info("added orders.%s", column)
        _allow_more_withdrawals(conn)


def _allow_more_withdrawals(conn: sqlite3.Connection) -> None:
    """One withdrawal per order was a UNIQUE constraint, and SQLite can only drop
    that by building the table again. Earlier rows ended their order: by the link."""
    if any(r["name"] == "by_order_link" for r in conn.execute("PRAGMA table_info(withdrawals)")):
        return
    create = SCHEMA[SCHEMA.index("CREATE TABLE IF NOT EXISTS withdrawals ("):]
    create = create[:create.index(");") + 1]
    columns = "id, order_id, name, email, note, statement, statutory, submitted_at"
    conn.execute("BEGIN IMMEDIATE")
    conn.execute("ALTER TABLE withdrawals RENAME TO withdrawals_before")
    conn.execute(create)
    conn.execute(f"INSERT INTO withdrawals ({columns}) SELECT {columns} FROM withdrawals_before")
    conn.execute("DROP TABLE withdrawals_before")
    conn.commit()
    log.info("withdrawals: more than one per order")


def load_terms() -> None:
    """Remember the current terms (terms.json, written by export-catalogue.ts)."""
    global TERMS_VERSION
    with open(TERMS_PATH, encoding="utf-8") as fh:
        data = json.load(fh)
    with connect() as conn:
        for lang, text in data["texts"].items():
            conn.execute("INSERT OR IGNORE INTO terms VALUES (?, ?, ?)",
                         (data["version"], lang, text))
            kept = conn.execute("SELECT text FROM terms WHERE version = ? AND lang = ?",
                                (data["version"], lang)).fetchone()["text"]
            if kept != text:
                raise RuntimeError(
                    f"terms {data['version']} ({lang}) changed without a new version number")
    TERMS_VERSION = data["version"]


def terms_text(version: str | None, lang: str) -> str:
    with connect() as conn:
        row = conn.execute(
            "SELECT text FROM terms WHERE version = ? ORDER BY lang = ? DESC, lang = 'en' DESC",
            (version, lang)).fetchone()
    return row["text"] if row else ""


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


# --------------------------------------------------------------------------
# ERP client
# --------------------------------------------------------------------------


class ErpError(RuntimeError):
    """Raised when the ERP cannot be reached or refuses the call."""

    status: int | None = None  # the HTTP status, when there was an answer


def erp_call(method: str, path: str, payload: dict | None = None, raw_pdf: bool = False):
    if not ERP_BASE_URL:
        raise ErpError("ERP_BASE_URL is not configured")
    url = f"{ERP_BASE_URL}/{path.lstrip('/')}"
    body = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(url, data=body, method=method)
    req.add_header("Accept", "application/json")
    if body is not None:
        req.add_header("Content-Type", "application/json")
    if ERP_TOKEN:
        req.add_header("Authorization", f"Bearer {ERP_TOKEN}")
    try:
        with urllib.request.urlopen(req, timeout=ERP_TIMEOUT) as resp:
            raw = resp.read()
    except urllib.error.HTTPError as exc:
        detail = exc.read()[:500].decode("utf-8", "replace")
        error = ErpError(f"{method} {path} -> HTTP {exc.code}: {detail}")
        error.status = exc.code
        raise error from exc
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise ErpError(f"{method} {path} -> {exc}") from exc
    if raw_pdf:
        if not raw.startswith(b"%PDF"):
            raise ErpError(f"{method} {path} -> response is not a PDF")
        return raw
    if not raw:
        return {}
    try:
        return json.loads(raw)
    except ValueError as exc:
        raise ErpError(f"{method} {path} -> response is not JSON") from exc


def erp_on_hand_strict(sku: str) -> float | None:
    """Quantity the ERP believes is on hand.

    Raises ErpError when the ERP could not be reached — the caller decides
    whether to fall back to the last answer. Returns None when the ERP
    answered but knows no such SKU, which is NOT zero either.
    """
    rows = erp_call("GET", f"/inventory/on-hand?sku={urllib.parse.quote(sku)}")
    return _sum_on_hand(rows)


def _sum_on_hand(rows) -> float | None:
    """The ERP's shop module answers [{"sku": ..., "qty": 0.0}]; other callers
    and the development stand-in say "quantity". Accept either, and treat rows
    we cannot read as unknown rather than as nothing in stock."""
    if isinstance(rows, dict):
        rows = rows.get("items", [])
    total = None
    for row in rows or []:
        if not isinstance(row, dict):
            continue
        value = row.get("qty", row.get("quantity"))
        try:
            total = (total or 0.0) + float(value)
        except (TypeError, ValueError):
            continue
    return total


# A page view must not become an ERP request: the number moves when goods are
# received, not by the second. None is remembered too — an ERP that is down
# should not be asked again by every visitor.
STOCK_TTL = 120.0
_stock_cache: dict[str, tuple[float, dict]] = {}
_stock_lock = threading.Lock()


def remember_stock(sku: str, qty: float) -> None:
    with connect() as conn:
        conn.execute(
            "INSERT INTO stock_seen (sku, qty, fetched_at) VALUES (?, ?, ?)"
            " ON CONFLICT(sku) DO UPDATE SET qty = excluded.qty,"
            " fetched_at = excluded.fetched_at",
            (sku, float(qty), time.time()),
        )


def last_stock_seen(sku: str) -> tuple[float, float] | None:
    """(quantity, when it was read). None when the ERP has never answered."""
    with connect() as conn:
        row = conn.execute(
            "SELECT qty, fetched_at FROM stock_seen WHERE sku = ?", (sku,)
        ).fetchone()
    return (row["qty"], row["fetched_at"]) if row else None


# An order holds its motors until the courier has them; from then on the ERP's
# own count no longer includes them.
HOLDING_STATUSES = ("awaiting_confirmation", "awaiting_payment", "paid", "in_production")


def promised(sku: str, conn: sqlite3.Connection) -> int:
    """How many pieces of this SKU open orders are already waiting for."""
    row = conn.execute(
        "SELECT COALESCE(SUM(l.quantity), 0) AS n FROM order_lines l"
        " JOIN orders o ON o.id = l.order_id"
        f" WHERE l.sku = ? AND o.status IN ({','.join('?' * len(HOLDING_STATUSES))})",
        (sku, *HOLDING_STATUSES),
    ).fetchone()
    return int(row["n"])


def out_of_stock(lines: list[dict], conn: sqlite3.Connection) -> list[str]:
    """The SKUs of which there are not enough left to sell (owner, 2026-12-22:
    what is not in stock cannot be bought). Stock nobody has ever told us
    about is not stock."""
    wanted: dict[str, int] = {}
    counted: dict[str, float | None] = {}
    for line in lines:
        wanted[line["sku"]] = wanted.get(line["sku"], 0) + line["quantity"]
        counted[line["sku"]] = line["onHand"]
    return [
        sku for sku, quantity in wanted.items()
        if counted[sku] is None or counted[sku] - promised(sku, conn) < quantity
    ]


def stock_of(sku: str, fresh: bool = False) -> dict:
    """What the shop knows about one SKU's availability.

    Three different answers, and they must not be confused with one another:
      {"onHand": n}                  — the ERP said so, just now;
      {"onHand": n, "stale": True}   — the ERP is down, this is what it last
                                       said and when (owner, 2026-12-21);
      {"onHand": None}               — nobody has ever told us.
    """
    now = time.time()
    with _stock_lock:
        hit = _stock_cache.get(sku)
        if hit and not fresh and now - hit[0] < STOCK_TTL:
            return dict(hit[1])
    try:
        value = erp_on_hand_strict(sku)
        answer = {"onHand": value, "stale": False, "asOf": now}
        if value is not None:
            remember_stock(sku, value)
    except ErpError as exc:
        # Not "nothing in stock": the ERP is simply not answering. Show what it
        # last said, with the time, so the page does not blank out mid-sale.
        log.warning("stock lookup failed for %s: %s", sku, exc)
        seen = last_stock_seen(sku)
        answer = (
            {"onHand": seen[0], "stale": True, "asOf": seen[1]}
            if seen
            else {"onHand": None, "stale": True, "asOf": None}
        )
    with _stock_lock:
        _stock_cache[sku] = (now, answer)
    return dict(answer)


def stock_view() -> list[dict]:
    """What the shop may say about availability, for the sellable products.

    `onHand` is null when nothing is known, and that is NOT zero: the page
    prints a quantity only for a positive number, so a shop that has never
    heard from the ERP says nothing rather than "out of stock".
    """
    items = []
    for item in (CATALOGUE.all() if CATALOGUE else []):
        if item.get("priceNetEur") is None:
            continue
        items.append({"sku": item["sku"], **stock_of(item["sku"])})
    return items


# --------------------------------------------------------------------------
# Identity — single sign-on with AeroStator
# --------------------------------------------------------------------------


class AuthError(RuntimeError):
    """The caller sent a token we could not accept — answered as 401."""


def vies_status(raw_vat_id: str) -> dict:
    """
    What VIES says about this VAT id, with a short-lived cache.

    Only decided answers (valid / invalid) are cached. "unverified" means we
    could not ask, and caching that would turn one network hiccup into a day
    of wrongly charged business customers.
    """
    key = raw_vat_id.strip().upper().replace(" ", "")
    now = time.time()
    with connect() as conn:
        row = conn.execute(
            "SELECT status, name, address, detail, checked_at FROM vies_cache WHERE vat_id = ?",
            (key,),
        ).fetchone()
    if row and now - row["checked_at"] < VIES_CACHE_TTL:
        parts = vies.split_vat_id(key)
        return {
            "status": row["status"],
            "country": parts[0] if parts else None,
            "number": parts[1] if parts else None,
            "name": row["name"],
            "address": row["address"],
            "detail": row["detail"],
            "cached": True,
        }

    result = vies.check(raw_vat_id)
    if result["status"] in ("valid", "invalid"):
        with connect() as conn:
            conn.execute(
                """INSERT INTO vies_cache (vat_id, status, name, address, detail, checked_at)
                   VALUES (?, ?, ?, ?, ?, ?)
                   ON CONFLICT(vat_id) DO UPDATE SET
                       status = excluded.status, name = excluded.name,
                       address = excluded.address, detail = excluded.detail,
                       checked_at = excluded.checked_at""",
                (key, result["status"], result.get("name"), result.get("address"),
                 result.get("detail"), now),
            )
    return {**result, "cached": False}


def sso_available() -> bool:
    return bool(AEROSTATOR_USERINFO_URL)


def identity_from_token(token: str) -> dict:
    """
    Resolve an AeroStator access token to the person behind it.

    A token we cannot check is an error, never an anonymous customer: that
    distinction is what stops a forged header from quietly becoming an order
    attributed to somebody else.
    """
    token = (token or "").strip()
    if not token:
        raise AuthError("no token")
    if not sso_available():
        raise AuthError("sign-in is not configured")

    # Asked every time: AeroStator alone knows whether a session still stands.
    req = urllib.request.Request(AEROSTATOR_USERINFO_URL, method="GET")
    req.add_header("Accept", "application/json")
    req.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(req, timeout=ERP_TIMEOUT) as resp:
            data = json.loads(resp.read() or b"{}")
    except urllib.error.HTTPError as exc:
        if exc.code in (401, 403):
            raise AuthError("the AeroStator session is not valid") from exc
        raise AuthError(f"AeroStator returned HTTP {exc.code}") from exc
    except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
        # Reachability problems must not be read as "not signed in".
        raise AuthError(f"could not reach AeroStator: {exc}") from exc

    subject = str(data.get("sub") or data.get("id") or "").strip()
    email = str(data.get("email") or "").strip()
    if not subject:
        raise AuthError("AeroStator did not identify the user")

    return {
        "sub": subject,
        "email": email,
        "name": str(data.get("name") or "").strip(),
        "issuer": AEROSTATOR_ISSUER,
    }


def bearer_of(headers) -> str:
    raw = headers.get("Authorization", "")
    if raw.lower().startswith("bearer "):
        return raw[7:].strip()
    return ""


# --------------------------------------------------------------------------
# Quoting
# --------------------------------------------------------------------------

COUNTRY_RE = re.compile(r"^[A-Za-z]{2}$")
EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
PHONE_RE = re.compile(r"^\+[1-9]\d{6,14}$")


def is_email(text: str) -> bool:
    """An address has at most 254 characters; that is looked at first, the
    pattern takes long over a long text."""
    return len(text) <= 254 and EMAIL_RE.match(text) is not None


class PriceChanged(Exception):
    """The total is no longer the one the customer agreed to. Carries the new quote."""

    def __init__(self, quote: dict):
        super().__init__("the total has changed")
        self.quote = quote


class Invalid(ValueError):
    """Client error — reported as 400 with the message."""


def _validated_lines(raw_lines: object) -> list[tuple[dict, int]]:
    if not isinstance(raw_lines, list) or not raw_lines:
        raise Invalid("lines must be a non-empty list")
    if len(raw_lines) > MAX_LINES:
        raise Invalid(f"at most {MAX_LINES} lines")
    out: list[tuple[dict, int]] = []
    for entry in raw_lines:
        if not isinstance(entry, dict):
            raise Invalid("each line must be an object")
        sku = str(entry.get("sku", "")).strip()
        item = CATALOGUE.get(sku) if CATALOGUE else None
        if item is None:
            raise Invalid(f"unknown sku {sku!r}")
        asked = entry.get("quantity", 1)
        try:
            qty = int(asked)
        except (TypeError, ValueError, OverflowError):
            raise Invalid(f"quantity for {sku} is not a number") from None
        if isinstance(asked, bool) or (isinstance(asked, float) and asked != qty):
            raise Invalid(f"quantity for {sku} is not a whole number")
        if qty < 1 or qty > MAX_QTY_PER_LINE:
            raise Invalid(f"quantity for {sku} must be 1..{MAX_QTY_PER_LINE}")
        if item.get("priceNetEur") is None:
            # Quote-only product: it has no price the shop may charge.
            raise Invalid(f"{sku} is not sold online — request a quote")
        out.append((item, qty))
    return out


def company_blocker(country: str, vat_check: dict, validated: bool | None) -> str | None:
    """Why this buyer is not yet a company we can sell to online, or None.

    Inside the EU a VIES-valid number is the proof. Outside it there is no such
    register, so the order names the company's registration number and a person
    looks at it."""
    if country not in EU_COUNTRIES or validated:
        return None
    return {
        "not-provided": "vat-id-required",
        "unverified": "vat-id-unverified",
        # Valid, but not in the country the goods go to.
        "valid": "manual-review",
    }.get(vat_check["status"], "vat-id-invalid")


def confirmation_reasons(country: str, purpose: str) -> list[str]:
    if country not in EU_COUNTRIES:
        return ["export"]
    if purpose in PURPOSES and purpose != "resale" and country not in PACKAGING_COUNTRIES:
        return ["packaging"]
    return []


def build_quote(data: dict, fresh_stock: bool = False) -> dict:
    """Price a cart. Creates nothing: no order, no reservation, no payment."""
    country = str(data.get("destinationCountry", "")).strip()
    if not COUNTRY_RE.match(country):
        raise Invalid("destinationCountry must be a two-letter country code")
    customer_type = str(data.get("customerType", "consumer")).strip()
    if customer_type not in ("consumer", "business"):
        raise Invalid("customerType must be 'consumer' or 'business'")

    # A reverse charge means giving up 22 % of the invoice because the buyer
    # says it is a VAT-registered business elsewhere in the EU. That claim is
    # checked here, against VIES — never taken from the request. Any
    # `vatIdValidated` the browser sends is ignored on purpose: trusting it
    # would let a buyer pick their own tax rate by editing one field.
    raw_vat_id = str(data.get("vatId", "")).strip()
    if len(raw_vat_id) > 32:
        raise Invalid("vatId is too long to be a VAT number")
    # A consumer gives no VAT number, and "no number" is one of the four
    # answers the ERP accepts — an absent field is not. Say it plainly.
    vat_check: dict = {
        "status": "not-provided", "country": None, "number": None,
        "name": None, "address": None, "detail": None, "cached": False,
    }
    vat_id_validated: bool | None = None
    if customer_type == "business" and raw_vat_id:
        vat_check = vies_status(raw_vat_id)
        # The id must belong to the country the goods are going to. A valid id
        # from a third member state is a triangulation case, not an automatic
        # exemption, so it goes to a human instead of to 0 %.
        same_state = (vat_check.get("country") or "") == country.upper()
        vat_id_validated = vat_check["status"] == "valid" and same_state
        if vat_check["status"] == "valid" and not same_state:
            vat_check = dict(vat_check)
            vat_check["detail"] = (
                f"valid {vat_check['country']} number, but delivery is to {country.upper()}"
                " — checked by a person before any exemption"
            )

    lines = _validated_lines(data.get("lines"))
    treatment = resolve_vat(country, customer_type, vat_id_validated)
    rate_bp = treatment["rateBp"]

    priced = []
    net_total = vat_total = 0
    for item, qty in lines:
        unit_net = round_cents(float(item["priceNetEur"]) * 100)
        net = unit_net * qty
        vat = 0 if rate_bp is None else vat_of(net, rate_bp)
        net_total += net
        vat_total += vat
        on_hand = stock_of(item["sku"], fresh_stock)["onHand"]
        priced.append(
            {
                "sku": item["sku"],
                "title": item.get("title", item["sku"]),
                "quantity": qty,
                "unitNetCents": unit_net,
                "netCents": net,
                "vatCents": vat,
                "grossCents": net + vat,
                "onHand": on_hand,
                "leadTime": item.get("leadTime"),
                "packaging": item.get("packaging"),
            }
        )

    blockers = []
    confirmation: list[str] = []
    if not ORDERS_OPEN:
        blockers.append("not-open")
    if country.upper() not in documents.COUNTRIES:
        # Not on the checkout's list (China, for one, is supplied from the factory).
        blockers.append("country-not-served")
    if rate_bp is None:
        blockers.append("vat-undetermined")
    if customer_type == "business":
        blocker = company_blocker(country.upper(), vat_check, vat_id_validated)
        if blocker:
            blockers.append(blocker)
        confirmation = confirmation_reasons(country.upper(), str(data.get("purpose") or ""))
    else:
        if not SELL_TO_CONSUMERS:
            blockers.append("companies-only")
        if treatment.get("requiresManualReview"):
            blockers.append("manual-review")
    with connect() as conn:
        short = out_of_stock(priced, conn)
    if short:
        blockers.append("out-of-stock")

    # --- shipping --------------------------------------------------------
    # Carriage follows the goods: it is an ancillary cost of the same supply,
    # so it takes the rate the goods take, including 0 % on a reverse charge.
    shipping = None
    shipping_error = None
    try:
        packages = eurosender.build_packages(priced)
        options = eurosender.quote(
            packages,
            {
                "country": country,
                "postcode": data.get("destinationPostcode"),
                "city": data.get("destinationCity"),
            },
        )
        chosen = options[0]
        ship_net = chosen["netCents"]
        ship_vat = 0 if rate_bp is None else vat_of(ship_net, rate_bp)
        shipping = {
            "service": chosen["service"],
            "courierId": chosen.get("courierId"),
            "estimatedDays": chosen["estimatedDays"],
            "minPickupDate": chosen.get("minPickupDate"),
            "netCents": ship_net,
            "vatCents": ship_vat,
            "grossCents": ship_net + ship_vat,
            "alternatives": options[1:4],
        }
        net_total += ship_net
        vat_total += ship_vat
    except eurosender.ShippingUnavailable as exc:
        shipping_error = str(exc)
        blockers.append("shipping-unquoted")
        log.info("no shipping rate: %s", exc)

    # The order that crosses the limit already owes the destination's VAT. The
    # shop must not charge 22 % on it, so it stops until OSS is set up.
    if treatment["kind"] == "eu-consumer-origin":
        with connect() as conn:
            sold = eu_consumer_sales_cents(conn)
        if sold + net_total > EU_CONSUMER_LIMIT_CENTS:
            log.error("EU consumer sales reached EUR %.2f of 10,000: register for OSS and set"
                      " OSS_ACTIVE before selling on", (sold + net_total) / 100)
            blockers.append("manual-review")
        elif sold + net_total > EU_CONSUMER_LIMIT_CENTS * 0.8:
            log.warning("EU consumer sales are at EUR %.2f of 10,000", (sold + net_total) / 100)

    for line in priced:
        line.pop("packaging", None)

    return {
        "currency": "EUR",
        "lines": priced,
        "vatTreatment": treatment,
        # What VIES actually said, so the page can tell a business customer why
        # it is being charged VAT instead of silently charging it.
        "vatIdCheck": vat_check,
        "shipping": shipping,
        "shippingError": shipping_error,
        "netCents": net_total,
        "vatCents": vat_total,
        "grossCents": net_total + vat_total,
        "netDisplay": format_eur(net_total),
        "grossDisplay": format_eur(net_total + vat_total),
        # Nothing may be charged until the delivery cost is known: the total
        # would not be the total.
        "payable": not blockers,
        "blockers": blockers,
        "outOfStock": short,
        # Not a refusal: the order can be placed, but nobody pays before a
        # person has confirmed it.
        "needsConfirmation": confirmation,
    }


# --------------------------------------------------------------------------
# Orders
# --------------------------------------------------------------------------


def normalise_phone(raw: object) -> str:
    """International form (E.164), which is what the couriers accept."""
    phone = str(raw or "")
    # "+386 (0)40": that zero is dialled only inside the country. With it the
    # number is one nobody can call. Italy alone keeps it.
    if not re.match(r"\s*(\+|00)\s*39", phone):
        phone = re.sub(r"\(\s*0\s*\)", "", phone, count=1)
    phone = re.sub(r"[\s().\-/]", "", phone)
    if phone.startswith("00"):
        phone = "+" + phone[2:]
    if not PHONE_RE.match(phone):
        raise Invalid("a phone number with the country code is required, e.g. +386 40 123 456")
    return phone


def _text(value: object, limit: int = 300) -> str:
    return " ".join(str(value or "").split())[:limit]


def company_details(data: dict, customer: dict, quote: dict) -> dict:
    """What a company tells us about itself and the purchase, checked."""
    country = str(data.get("destinationCountry", "")).strip().upper()
    details = {
        "company": _text(customer.get("company")),
        "registrationNumber": _text(customer.get("registrationNumber"), 64),
        "purpose": str(data.get("purpose") or "").strip(),
        "application": _text(customer.get("application"), 1000),
        "declaration": data.get("businessDeclaration") is True,
    }
    if len(details["company"]) < 2:
        raise Invalid("a company name is required")
    if country not in EU_COUNTRIES and len(details["registrationNumber"]) < 3:
        raise Invalid("a company registration number is required")
    if details["purpose"] not in PURPOSES:
        raise Invalid("say what the motors are for")
    if quote["needsConfirmation"] and len(details["application"]) < 3:
        raise Invalid("say in what product or machine the motors will be used")
    if not details["declaration"]:
        raise Invalid("confirm that you order for the company")
    return details


def delivery_address(data: dict, customer: dict) -> dict:
    """Where the parcel goes: complete, and in the country the order was priced for.

    VAT and carriage follow destinationCountry; the courier, the papers and the
    ERP follow the address. One order must not say two different things."""
    given = customer.get("address")
    given = given if isinstance(given, dict) else {}
    address = {key: _text(given.get(key), 200)
               for key in ("line1", "line2", "postcode", "city", "country")}
    address["country"] = address["country"].upper()
    if len(address["line1"]) < 3 or not address["postcode"] or not address["city"]:
        raise Invalid("a complete delivery address is required")
    if address["country"] != str(data.get("destinationCountry", "")).strip().upper():
        raise Invalid("the delivery address must be in the country the order was priced for")
    return {key: value for key, value in address.items() if value}


def _reference() -> str:
    return "EM-" + datetime.now(timezone.utc).strftime("%y%m%d") + "-" + uuid.uuid4().hex[:6].upper()


def create_order(data: dict, identity: dict | None = None) -> dict:
    """
    Create the order and its ERP hand-off BEFORE any payment starts (spec §3).

    `requestId` makes this idempotent: the same key always returns the same
    order, so a double-submitted checkout cannot produce two orders.

    `identity`, when present, is the AeroStator account the browser proved it
    was signed in as — already verified by the caller, never taken from the
    request body. A signed-in customer does not retype anything we already
    know, which is the point of the single sign-on.
    """
    request_id = str(data.get("requestId", "")).strip()
    if not (8 <= len(request_id) <= 64):
        raise Invalid("requestId must be 8..64 characters")

    customer = data.get("customer")
    if not isinstance(customer, dict):
        customer = {}
    customer = dict(customer)

    if identity:
        # The account is the trusted part of the record; anything the browser
        # sent about who the buyer is gives way to it.
        customer["account"] = {"issuer": identity["issuer"], "sub": identity["sub"]}
        if identity.get("email"):
            customer["email"] = identity["email"]
        if identity.get("name") and not customer.get("name"):
            customer["name"] = identity["name"]

    # Whether the buyer is a consumer decides whether the statutory right of
    # withdrawal exists at all — and that question gets asked after delivery,
    # when the cart is long gone. Keep the answer with the order.
    customer["customerType"] = (
        "business" if str(data.get("customerType", "consumer")).strip() == "business"
        else "consumer"
    )

    email = str(customer.get("email", "")).strip()
    if not is_email(email):
        raise Invalid("a valid customer email is required")

    # No courier takes a parcel without a phone number for the recipient.
    customer["phone"] = normalise_phone(customer.get("phone"))
    customer["address"] = delivery_address(data, customer)
    customer["name"] = _text(customer.get("name"), 200)
    if len(customer["name"]) < 2:
        raise Invalid("a contact person is required")

    # The VAT id lives with the rest of the customer's details in the order
    # body, but the quote reads it from the top level. Carry it across rather
    # than let a business be charged VAT because of where the field sat. The
    # number that is checked is also the one on the papers and in the ERP.
    vat_id = str(data.get("vatId") or "").strip() or str(customer.get("vatId") or "").strip()
    data = {**data, "vatId": vat_id}
    customer.pop("vatId", None)
    if vat_id:
        customer["vatId"] = vat_id

    with connect() as conn:
        placed = conn.execute(
            "SELECT 1 FROM orders WHERE request_id = ?", (request_id,)
        ).fetchone()
    # A repeated request is answered with the order it already made, whatever
    # has happened to the price or the shelf since.
    quote = None
    if not placed:
        quote = build_quote(data, fresh_stock=True)
        if not quote["payable"]:
            raise Invalid("this cart cannot be ordered online: " + ", ".join(quote["blockers"]))
        if customer["customerType"] == "business":
            customer.update(company_details(data, customer, quote))
            if data.get("termsVersion") != TERMS_VERSION:
                raise Invalid("the terms have changed, reload the page and read them again")
        # An order binds the buyer to the total they saw, and to no other.
        if data.get("agreedGrossCents") != quote["grossCents"]:
            raise PriceChanged(quote)

    with connect() as conn:
        conn.execute("BEGIN IMMEDIATE")
        existing = conn.execute(
            "SELECT reference, access_token FROM orders WHERE request_id = ?", (request_id,)
        ).fetchone()
        if existing:
            log.info("idempotent replay of %s", request_id)
            return {
                "reference": existing["reference"],
                "accessToken": existing["access_token"],
                "replay": True,
            }
        # Again, now that nobody else can order: the last motor is sold once.
        if out_of_stock(quote["lines"], conn):
            raise Invalid("this cart cannot be ordered online: out-of-stock")

        reference = _reference()
        token = uuid.uuid4().hex
        stamp = now_iso()
        held = bool(quote["needsConfirmation"])
        # The quote knows what was bought; the ERP also has to know WHO bought
        # it, or it cannot open a customer card, address a delivery note or
        # raise an invoice. Send the buyer with the order.
        for_erp = {
            "reference": reference,
            "createdAt": stamp,
            "customerType": customer["customerType"],
            "customer": customer,
            **quote,
        }
        cur = conn.execute(
            """INSERT INTO orders (reference, access_token, request_id, status,
                                   staff_key, held_payload, terms_version, currency,
                                   customer, vat_treatment, net_cents, vat_cents, gross_cents,
                                   shipping_service, shipping_net_cents, shipping_vat_cents,
                                   created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, 'EUR', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                reference,
                token,
                request_id,
                "awaiting_confirmation" if held else "awaiting_payment",
                uuid.uuid4().hex if held else None,
                json.dumps(for_erp, ensure_ascii=False) if held else None,
                TERMS_VERSION if customer["customerType"] == "business" else None,
                json.dumps(customer, ensure_ascii=False),
                json.dumps(quote["vatTreatment"], ensure_ascii=False),
                quote["netCents"],
                quote["vatCents"],
                quote["grossCents"],
                (quote["shipping"] or {}).get("service"),
                (quote["shipping"] or {}).get("netCents", 0),
                (quote["shipping"] or {}).get("vatCents", 0),
                stamp,
                stamp,
            ),
        )
        order_id = cur.lastrowid
        for line in quote["lines"]:
            conn.execute(
                """INSERT INTO order_lines (order_id, sku, title, quantity, unit_net_cents,
                                            net_cents, vat_cents, gross_cents)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    order_id,
                    line["sku"],
                    line["title"],
                    line["quantity"],
                    line["unitNetCents"],
                    line["netCents"],
                    line["vatCents"],
                    line["grossCents"],
                ),
            )
        # Mails are queued, not sent inline: a slow or unreachable mail server
        # must not fail an order that is already recorded.
        mail = {"reference": reference, "token": token, "email": email,
                "locale": str(customer.get("locale") or "en")}
        if held:
            # Nothing reaches the ERP and nobody pays until sales has said yes.
            enqueue(conn, order_id, "request.received", mail)
            enqueue(conn, order_id, "request.staff", {"reference": reference})
        else:
            enqueue(conn, order_id, "order.created", for_erp)
            # The confirmation carries the proforma (Terms, section 5). When the
            # ERP issues it, the buyer hears "received" now and the rest then.
            enqueue(conn, order_id,
                    "request.received" if ERP_DOCUMENTS else "order.confirmation", mail)

    return {"reference": reference, "accessToken": token, "replay": False}


def same_secret(given: str, ours: str | None) -> bool:
    return bool(ours) and hmac.compare_digest(given.encode("utf-8", "replace"), ours.encode())


def staff_order(reference: str, key: str) -> sqlite3.Row | None:
    """The order behind the link in the mail to sales, or None."""
    with connect() as conn:
        row = conn.execute(
            "SELECT * FROM orders WHERE reference = ?", (reference,)).fetchone()
    if row is None or not same_secret(key, row["staff_key"]):
        return None
    return row


CONFIRM_WITHIN_DAYS = 5  # working days, Terms section 5


def holidays(year: int) -> set:
    """Work-free public holidays in Slovenia."""
    # Easter Sunday, the anonymous Gregorian algorithm.
    a, b, c = year % 19, year // 100, year % 100
    h = (19 * a + b - b // 4 - (b - (b + 8) // 25 + 1) // 3 + 15) % 30
    k = (32 + 2 * (b % 4) + 2 * (c // 4) - h - c % 4) % 7
    m = (a + 11 * h + 22 * k) // 451
    month, day = divmod(h + k - 7 * m + 114, 31)
    fixed = ((1, 1), (1, 2), (2, 8), (4, 27), (5, 1), (5, 2), (6, 25), (8, 15), (10, 31),
             (11, 1), (12, 25), (12, 26))
    return {date(year, *d) for d in fixed} | {date(year, month, day + 1) + timedelta(days=1)}


def lapses_on(created_at: str) -> date:
    """The last day on which an order that waits for sales can be confirmed."""
    day = datetime.fromisoformat(created_at).date()
    left = CONFIRM_WITHIN_DAYS
    while left:
        day += timedelta(days=1)
        if day.weekday() < 5 and day not in holidays(day.year):
            left -= 1
    return day


# A company's order before our confirmation has been mailed: still only an offer.
UNCONFIRMED = ("terms_version IS NOT NULL AND confirmed_at IS NULL"
               " AND status IN ('awaiting_confirmation', 'awaiting_payment')")


def lapse_held_once() -> int:
    """End the offers we did not confirm in time, and free their motors."""
    today = datetime.now(timezone.utc).date()
    with connect() as conn:
        waiting = conn.execute(
            f"SELECT * FROM orders WHERE {UNCONFIRMED}").fetchall()
        late = [row for row in waiting if today > lapses_on(row["created_at"])]
        for row in late:
            _end_held(conn, row, "lapsed")
    return len(late)


def _end_held(conn: sqlite3.Connection, row: sqlite3.Row, why: str, reason: str = "") -> bool:
    """Cancel a held order once and tell the buyer. `why`: declined or lapsed."""
    changed = conn.execute(
        "UPDATE orders SET status = 'cancelled', held_payload = NULL, updated_at = ?"
        f" WHERE id = ? AND {UNCONFIRMED}", (now_iso(), row["id"])).rowcount
    if changed:
        customer = json.loads(row["customer"])
        if row["status"] == "awaiting_payment":     # the ERP has this one already
            enqueue(conn, row["id"], "order.withdrawn", {
                "reference": row["reference"], "name": str(customer.get("name") or ""),
                "email": customer["email"], "note": "", "statutory": False,
                "statement": "Lapsed: our confirmation did not reach the buyer in time.",
                "submittedAt": now_iso(), "locale": str(customer.get("locale") or "en")})
        enqueue(conn, row["id"], f"request.{why}", {
            "reference": row["reference"], "token": row["access_token"],
            "email": customer["email"], "locale": str(customer.get("locale") or "en"),
            "reason": reason[:1000]})
        log.info("order %s %s", row["reference"], why)
    return bool(changed)


def notices(reference: str) -> list[dict]:
    """Withdrawals of this order that came without the order link, oldest first."""
    with connect() as conn:
        return [dict(r) for r in conn.execute(
            "SELECT w.id, w.name, w.email, w.note, w.submitted_at FROM withdrawals w"
            " JOIN orders o ON o.id = w.order_id"
            " WHERE o.reference = ? AND w.by_order_link = 0 ORDER BY w.id", (reference,))]


def decide_order(reference: str, key: str, accept: bool, reason: str = "",
                 seen: str = "") -> str | None:
    """Confirm or decline a held order. Returns its status; None = not found.

    Only the first decision counts, so a second click changes nothing. `seen` is
    the last notice of withdrawal the page showed: with a newer one the order is
    not confirmed, and the page comes back with the notice on it."""
    row = staff_order(reference, key)
    if row is None:
        return None
    stamp = now_iso()
    lapse_held_once()  # a lapsed offer can no longer be accepted
    with connect() as conn:
        conn.execute("BEGIN IMMEDIATE")
        waiting = conn.execute("SELECT status FROM orders WHERE id = ?", (
            row["id"],)).fetchone()["status"] == "awaiting_confirmation"
        if not accept:
            if waiting:     # only the first decision counts
                _end_held(conn, row, "declined", reason)
        elif str(conn.execute(
                "SELECT COALESCE(MAX(id), '') FROM withdrawals"
                " WHERE order_id = ? AND by_order_link = 0", (row["id"],)).fetchone()[0]) != seen:
            log.info("order %s not confirmed: a notice of withdrawal was not seen", reference)
        elif conn.execute(
            "UPDATE orders SET status = 'awaiting_payment', held_payload = NULL,"
            " updated_at = ? WHERE id = ? AND status = 'awaiting_confirmation'",
            (stamp, row["id"]),
        ).rowcount:
            customer = json.loads(row["customer"])
            enqueue(conn, row["id"], "order.created", json.loads(row["held_payload"]))
            if not ERP_DOCUMENTS:   # else it waits for the ERP's proforma
                enqueue(conn, row["id"], "order.confirmation", {
                    "reference": reference, "token": row["access_token"],
                    "email": customer["email"], "locale": str(customer.get("locale") or "en")})
            log.info("order %s confirmed by sales", reference)
        return conn.execute(
            "SELECT status FROM orders WHERE id = ?", (row["id"],)).fetchone()["status"]


def enqueue(conn: sqlite3.Connection, order_id: int, kind: str, payload: dict,
            part: str = "") -> None:
    """
    Queue one event for the ERP. The key is derived from the order and the
    kind, so replaying a provider webhook or retrying a request enqueues the
    same row rather than a second one (spec §6). `part` separates events that
    happen once per parcel rather than once per order.
    """
    event_key = f"{order_id}:{kind}" + (f":{part}" if part else "")
    conn.execute(
        """INSERT OR IGNORE INTO outbox (event_key, order_id, kind, payload, next_try_at)
           VALUES (?, ?, ?, ?, ?)""",
        (event_key, order_id, kind, json.dumps(payload, ensure_ascii=False), time.time()),
    )


def get_order(reference: str, token: str) -> dict | None:
    with connect() as conn:
        row = conn.execute(
            "SELECT * FROM orders WHERE reference = ?", (reference,)
        ).fetchone()
        # One answer for "no such order" and "not your order".
        if row is None or not same_secret(token, row["access_token"]):
            return None
        lines = conn.execute(
            "SELECT sku, title, quantity, net_cents, vat_cents, gross_cents"
            " FROM order_lines WHERE order_id = ?",
            (row["id"],),
        ).fetchall()
        withdrawal = conn.execute(
            # The buyer's own (by the order link) before one that may be somebody
            # else's; of their own the first, whose date counts; else the latest.
            "SELECT submitted_at, statement, statutory, by_order_link FROM withdrawals"
            " WHERE order_id = ? ORDER BY by_order_link DESC,"
            " CASE WHEN by_order_link THEN id ELSE -id END LIMIT 1",
            (row["id"],),
        ).fetchone()
        shipments = conn.execute(
            "SELECT carrier, service, tracking_no, tracking_url, status,"
            " handed_over_at, delivered_at FROM order_shipments"
            " WHERE order_id = ? AND status != 'cancelled' ORDER BY erp_id",
            (row["id"],),
        ).fetchall()
        # A completed payment outranks any later attempt.
        payment = conn.execute(
            "SELECT state, paid_at FROM payments WHERE order_id = ?"
            " ORDER BY state IN ('completed', 'mismatch') DESC, id DESC LIMIT 1",
            (row["id"],),
        ).fetchone()
        papers = conn.execute(
            "SELECT erp_id, kind, number, issued_at, valid_until, paid_at FROM order_documents"
            " WHERE order_id = ? AND NOT cancelled AND mailed_at IS NOT NULL"
            " ORDER BY issued_at, erp_id", (row["id"],)).fetchall()
    customer = json.loads(row["customer"])
    by_transfer = next((p["paid_at"] for p in papers if p["paid_at"]), None)
    return {
        "reference": row["reference"],
        # The buyer's own details, behind their own token: the proforma has to
        # be addressed to somebody.
        "customer": customer,
        "status": row["status"],
        # The delivery country, so the page can explain the VAT in the
        # customer's own language instead of echoing our English reason.
        "destinationCountry": ((customer.get("address") or {}).get("country") or ""),
        "currency": row["currency"],
        "netCents": row["net_cents"],
        "vatCents": row["vat_cents"],
        "grossCents": row["gross_cents"],
        "grossDisplay": format_eur(row["gross_cents"]),
        "shipping": {
            "service": row["shipping_service"],
            "netCents": row["shipping_net_cents"],
            "vatCents": row["shipping_vat_cents"],
            "grossCents": row["shipping_net_cents"] + row["shipping_vat_cents"],
        },
        "vatTreatment": json.loads(row["vat_treatment"]),
        "createdAt": row["created_at"],
        # The proforma is dated, and its price guaranteed, from here.
        "confirmedAt": row["confirmed_at"],
        "termsVersion": row["terms_version"],
        "payment": {
            # After a payment that did not match, a person sorts it out first.
            "canPayByCard": card_payable(row)
                            and not (payment and payment["state"] == "mismatch"),
            "state": payment["state"] if payment else None,
            "paidAt": (payment["paid_at"] if payment else None) or by_transfer,
        },
        # What we have mailed, so the page offers nothing the buyer has not got.
        "documents": [{"id": p["erp_id"], "kind": p["kind"], "number": p["number"],
                       "issuedAt": p["issued_at"], "validUntil": p["valid_until"]}
                      for p in papers],
        "lines": [dict(l) for l in lines],
        "shipments": [
            {
                "carrier": s["carrier"],
                "service": s["service"],
                "trackingNo": s["tracking_no"],
                "trackingUrl": s["tracking_url"],
                "status": s["status"],
                "handedOverAt": s["handed_over_at"],
                "deliveredAt": s["delivered_at"],
            }
            for s in shipments
        ],
        "withdrawal": (
            {
                "submittedAt": withdrawal["submitted_at"],
                "statement": withdrawal["statement"],
                "statutory": bool(withdrawal["statutory"]),
                "byOrderLink": bool(withdrawal["by_order_link"]),
            }
            if withdrawal else None
        ),
    }


# --------------------------------------------------------------------------
# Card payments (Revolut hosted checkout, see revolut.py)
# --------------------------------------------------------------------------
#
# The order exists before any payment does (spec §3), and only Revolut's own
# "completed" for the right amount, currency and reference makes it paid.

# One payment page per order at a time: two clicks must not open two pages
# that could both be paid.
# One lock per order (a few orders may share one): a slow answer from Revolut
# must not hold up other customers. Seen 2026-12-22: 35 s for one connection.
_PAYMENT_LOCKS = tuple(threading.Lock() for _ in range(64))


class PaymentUnavailable(Exception):
    """The provider could not be reached or refused. Nothing was charged."""


def card_payable(order: sqlite3.Row) -> bool:
    if not revolut.configured() or order["status"] != "awaiting_payment":
        return False
    if order["terms_version"] and not order["confirmed_at"]:
        return False
    # The proforma promises its price for this long and no longer.
    age = datetime.now(timezone.utc) - datetime.fromisoformat(
        order["confirmed_at"] or order["created_at"])
    return age <= timedelta(days=documents.PROFORMA_VALID_DAYS)


def start_payment(reference: str, token: str) -> dict | None:
    """Where to send the customer to pay. None when the order is not theirs."""
    with _PAYMENT_LOCKS[hash(reference) % len(_PAYMENT_LOCKS)]:
        if get_order(reference, token) is None:
            return None
        _refresh_open_payment(reference)
        payable = get_order(reference, token)["payment"]["canPayByCard"]
        with connect() as conn:
            order = conn.execute(
                "SELECT * FROM orders WHERE reference = ?", (reference,)
            ).fetchone()
            still_open = conn.execute(
                "SELECT checkout_url FROM payments WHERE order_id = ? AND state IN (?, ?, ?)"
                " ORDER BY id DESC LIMIT 1",
                (order["id"], *revolut.OPEN_STATES),
            ).fetchone()
        if not payable:
            raise Invalid("this order cannot be paid by card now")
        if still_open:
            return {"checkoutUrl": still_open["checkout_url"]}

        customer = json.loads(order["customer"])
        prefix = documents.URL_PREFIX.get(customer.get("locale"), "")
        # The access token stays out of this link: it is the customer's key to
        # the order and Revolut has no use for it. Their browser remembers it.
        back = (f"{documents.SITE_URL}{prefix}/order/"
                f"?ref={urllib.parse.quote(reference)}&from=card")
        try:
            made = revolut.create_order(
                reference, order["gross_cents"], order["currency"],
                str(customer.get("email") or ""), back,
            )
        except revolut.RevolutError as exc:
            log.error("order %s: no payment page: %s", reference, exc)
            raise PaymentUnavailable from exc
        with connect() as conn:
            conn.execute(
                """INSERT INTO payments (order_id, provider, provider_id, checkout_url,
                                         state, amount_cents, currency, created_at, checked_at)
                   VALUES (?, 'revolut', ?, ?, ?, ?, ?, ?, ?)""",
                (order["id"], made["id"], made["checkoutUrl"], made["state"],
                 order["gross_cents"], order["currency"], now_iso(), time.time()),
            )
        return {"checkoutUrl": made["checkoutUrl"]}


def _refresh_open_payment(reference: str) -> None:
    """Bring this order's open payment up to date, or say it cannot be done."""
    with connect() as conn:
        rows = conn.execute(
            "SELECT p.* FROM payments p JOIN orders o ON o.id = p.order_id"
            " WHERE o.reference = ? AND p.state IN (?, ?, ?)",
            (reference, *revolut.OPEN_STATES),
        ).fetchall()
    for row in rows:
        try:
            record_payment(row["provider_id"], revolut.get_order(row["provider_id"]))
        except revolut.RevolutError as exc:
            log.warning("order %s: payment not refreshed: %s", reference, exc)
            raise PaymentUnavailable from exc


def refresh_for_view(reference: str, token: str) -> None:
    """The customer is looking at the page: ask again, at most every 3 seconds."""
    with connect() as conn:
        due = conn.execute(
            "SELECT 1 FROM payments p JOIN orders o ON o.id = p.order_id"
            " WHERE o.reference = ? AND o.access_token = ? AND p.state IN (?, ?, ?)"
            " AND p.checked_at < ?",
            (reference, token, *revolut.OPEN_STATES, time.time() - 3),
        ).fetchone()
    if due and revolut.configured():
        try:
            _refresh_open_payment(reference)
        except PaymentUnavailable:
            pass  # the page shows the last known state; the poll tries again


def record_payment(provider_id: str, remote: dict) -> None:
    """Store what Revolut said. The first "completed" pays the order, once."""
    with connect() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute(
            """SELECT p.id, p.order_id, p.state, p.amount_cents, p.currency, o.reference,
                      o.status, o.access_token, o.customer
               FROM payments p JOIN orders o ON o.id = p.order_id
               WHERE p.provider_id = ?""", (provider_id,)
        ).fetchone()
        if row is None or row["state"] not in revolut.OPEN_STATES:
            return
        state = remote["state"]
        if state == "completed" and (
            remote["id"], remote["amountCents"], remote["currency"], remote["reference"]
        ) != (provider_id, row["amount_cents"], row["currency"], row["reference"]):
            # Money of the wrong size or for something else is a person's job:
            # the order is not paid, but the ERP hears that money arrived.
            log.error("order %s: payment %s is completed but does not match the order: "
                      "%s %s for %s. NOT marked paid", row["reference"], provider_id,
                      remote["amountCents"], remote["currency"], remote["reference"])
            state = "mismatch"
        stamp = now_iso()
        conn.execute(
            "UPDATE payments SET state = ?, checked_at = ?, paid_at = ? WHERE id = ?",
            (state, time.time(), stamp if state == "completed" else None, row["id"]),
        )
        if state not in ("completed", "mismatch"):
            return

        after_withdrawal = row["status"] in ("withdrawn", "cancelled")
        if state == "completed" and row["status"] == "awaiting_payment":
            conn.execute("UPDATE orders SET status = 'paid', updated_at = ? WHERE id = ?",
                         (stamp, row["order_id"]))
        enqueue(conn, row["order_id"], "order.paid", {
            "reference": row["reference"],
            "provider": "revolut",
            "environment": revolut.environment(),
            # Revolut's order id: what the shop asks about and what a person
            # searches for in Revolut Business.
            "providerPaymentId": provider_id,
            # What arrived, which is not always what was asked for.
            "amountCents": remote["amountCents"],
            "currency": remote["currency"],
            "paidAt": stamp,
            "afterWithdrawal": after_withdrawal,
        }, part=provider_id)
        if after_withdrawal:
            log.error("order %s was paid AFTER it was withdrawn: refund it in Revolut",
                      row["reference"])
        if after_withdrawal or state == "mismatch":
            return
        if row["status"] != "awaiting_payment":
            log.error("order %s was already paid when a card payment arrived: check for a"
                      " double payment", row["reference"])
        customer = json.loads(row["customer"])
        enqueue(conn, row["order_id"], "payment.receipt", {
            "reference": row["reference"], "token": row["access_token"],
            "email": customer.get("email"), "locale": str(customer.get("locale") or "en"),
        }, part=provider_id)
    log.info("order %s is paid (%s)", row["reference"], provider_id)


def poll_payments_once() -> int:
    """Ask Revolut about every open payment. Returns how many were asked."""
    with connect() as conn:
        rows = conn.execute(
            "SELECT p.provider_id, o.reference, o.status FROM payments p"
            " JOIN orders o ON o.id = p.order_id WHERE p.state IN (?, ?, ?) ORDER BY p.id",
            revolut.OPEN_STATES,
        ).fetchall()
    for row in rows:
        try:
            remote = revolut.get_order(row["provider_id"])
            # Nobody should be able to pay for a contract that has ended, or
            # again for an order whose transfer has arrived.
            if row["status"] != "awaiting_payment" and remote["state"] == "pending":
                revolut.cancel_order(row["provider_id"])
                remote = revolut.get_order(row["provider_id"])
            record_payment(row["provider_id"], remote)
        except revolut.RevolutError as exc:
            log.warning("order %s: payment not refreshed: %s", row["reference"], exc)
    return len(rows)


def payment_loop(stop: threading.Event) -> None:
    while not stop.wait(PAYMENT_INTERVAL):
        try:
            poll_payments_once()
        except Exception:  # never let the worker thread die
            log.exception("payment poll failed")


# --------------------------------------------------------------------------
# Withdrawal from the contract
# --------------------------------------------------------------------------
#
# Slovenia, ZVPot-1 (consolidated, as amended by ZVPot-1A, Ur. l. RS 1799/26):
#
#   art. 134    a consumer may withdraw within 14 days, no reason needed
#   art. 135(2) the "made to order" exception applies only to goods made to the
#               consumer's own precise instructions AND adapted to their
#               personal needs — a catalogue motor is neither, so the right
#               applies to everything this shop sells
#   art. 136    the 14 days run from the day the goods are physically received
#   art. 137    if we never told them about the right, the period is a YEAR
#   art. 138    the form is optional: any unambiguous statement withdraws
#   art. 138.a  a contract concluded through an online interface must offer a
#               withdrawal FUNCTION: permanently available, plainly labelled,
#               two steps (submit, then confirm), and the receipt we send back
#               must repeat the content and the date and time of submission
#
# Business buyers have no statutory right — ZVPot protects consumers. Their
# request is still recorded, and marked as what it is, rather than silently
# dropped or dressed up as something it is not.


# The same declaration again within this time is a second click, not a new one.
WITHDRAWAL_REPEAT_SECONDS = 3600
# Without the order link; more than this about one order is not a buyer any more.
WITHDRAWALS_WITHOUT_LINK = 5
# With it. Each one is a receipt by mail and a record in the ERP: from here on a
# person answers.
WITHDRAWALS_WITH_LINK = 10


def record_withdrawal(data: dict) -> dict:
    """
    Record a withdrawal. The same one sent again soon returns the first.

    A different one, or the same one later, is recorded with its own text and
    date and goes to the ERP too. The shop does not know whether our staff have
    declined the earlier one, the ERP does: it opens a new case, takes the order
    link as confirmation of an open case, or treats it as a repeat (SHOP.md 3).

    Identified by the access token from the customer's own order link, or by
    the order reference together with the email the order was placed with.
    Neither is a password, and that is deliberate — the law requires this
    function to be easy to reach. But a reference alone would let a passer-by
    cancel somebody else's motor, so something only the buyer has must match.
    """
    reference = str(data.get("reference", "")).strip().upper()
    token = str(data.get("token", "")).strip()
    name = _text(data.get("name"), 200)
    email = str(data.get("email", "")).strip()
    note = str(data.get("note", "")).strip()[:2000]

    if not reference:
        raise Invalid("an order reference is required")
    if not name:
        raise Invalid("a name is required")
    if not is_email(email):
        raise Invalid("a valid email is required")
    # Art. 138.a(3): the consumer confirms in a second, explicit step. The
    # server will not take a withdrawal that was never confirmed.
    if data.get("confirm") is not True:
        raise Invalid("the withdrawal has to be confirmed")

    with connect() as conn:
        conn.execute("BEGIN IMMEDIATE")  # two clicks at once are still one declaration
        row = conn.execute(
            "SELECT * FROM orders WHERE reference = ?", (reference,)
        ).fetchone()
        customer = json.loads(row["customer"]) if row else {}
        buyer = str(customer.get("email", "")).strip()
        # One answer for "no such order" and "not your order".
        by_link = row is not None and same_secret(token, row["access_token"])
        if row is None or not (by_link or (buyer and buyer.casefold() == email.casefold())):
            raise Invalid(
                "we could not match this to the order — use the link in your "
                "order confirmation, or write to sales@emotres.com"
            )

        earlier = conn.execute(
            "SELECT * FROM withdrawals WHERE order_id = ? AND by_order_link = ? ORDER BY id DESC",
            (row["id"], 1 if by_link else 0),
        ).fetchall()
        since = (datetime.now(timezone.utc) - timedelta(seconds=WITHDRAWAL_REPEAT_SECONDS)
                 ).isoformat(timespec="seconds")
        # Only one with the same content is given back: another one may be
        # somebody else's, and what they wrote is not for this visitor.
        existing = next((w for w in earlier if w["submitted_at"] >= since
                         and (w["name"], w["email"].casefold(), w["note"] or "")
                         == (name, email.casefold(), note)), None)
        if existing:
            log.info("withdrawal of %s submitted again — returning the first", reference)
            return {
                "reference": reference,
                "submittedAt": existing["submitted_at"],
                "statement": existing["statement"],
                "statutory": bool(existing["statutory"]),
                "replay": True,
            }
        if not by_link and len(earlier) >= WITHDRAWALS_WITHOUT_LINK:
            raise Invalid(
                "we have already recorded a withdrawal of this order several times — "
                "use the link in your order confirmation, or write to sales@emotres.com"
            )
        if by_link and len(earlier) >= WITHDRAWALS_WITH_LINK:
            raise Invalid(
                "we have already recorded a withdrawal of this order several times — "
                "write to sales@emotres.com"
            )

        order = get_order(reference, row["access_token"])
        statutory = customer.get("customerType", "consumer") != "business"
        locale = str(customer.get("locale") or "en")
        # Their own declaration, in the language they bought in: we have to
        # read it back to them (art. 138.a(4)), and an acknowledgement nobody
        # can read acknowledges nothing.
        statement = documents.withdrawal_statement(
            order, name, note, locale, catalogue_title
        )
        stamp = now_iso()
        part = str(conn.execute(
            """INSERT INTO withdrawals (order_id, name, email, note, statement,
                                        statutory, submitted_at, by_order_link)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (row["id"], name, email, note or None, statement, 1 if statutory else 0, stamp,
             1 if by_link else 0),
        ).lastrowid)
        # Without the order link we have a reference and an address, which other
        # people may know. The declaration counts from now and the buyer has the
        # receipt, but the order goes on until our staff have checked: in the
        # ERP, or on our staff page while the ERP does not have the order yet.
        #
        # A consumer's declaration ends the contract. A business only asks; the
        # order stands until somebody has answered (Terms, section 10). But an
        # order we have not confirmed yet can simply be taken back (section 5).
        unconfirmed = not statutory and conn.execute(
            f"SELECT 1 FROM orders WHERE id = ? AND {UNCONFIRMED}", (row["id"],)).fetchone()
        taken_back = bool(unconfirmed) and by_link
        if taken_back:
            conn.execute(
                "UPDATE orders SET status = 'cancelled', held_payload = NULL, updated_at = ?"
                " WHERE id = ?", (stamp, row["id"]))
        if statutory and by_link:
            conn.execute(
                "UPDATE orders SET status = 'withdrawn', updated_at = ? WHERE id = ?",
                (stamp, row["id"]),
            )
        payload = {
            "reference": reference,
            "name": name, "email": email, "note": note,
            "statement": statement, "statutory": statutory, "submittedAt": stamp,
            "locale": locale, "takenBack": taken_back, "byOrderLink": by_link,
        }
        # The ERP has to stop the order; the customer has to get the receipt
        # art. 138.a(4) promises them. Neither may be lost if the other fails.
        #
        # Only the receipt carries the access token, and only because it has to
        # read the order back. The token is the customer's key to their own
        # order: it has no business in a record the ERP keeps for years.
        # An order that ended before we confirmed it was never sent to the ERP.
        if conn.execute("SELECT 1 FROM outbox WHERE order_id = ? AND kind = 'order.created'",
                        (row["id"],)).fetchone():
            enqueue(conn, row["id"], "order.withdrawn", payload, part=part)
        elif row["status"] == "awaiting_confirmation" and not by_link:
            enqueue(conn, row["id"], "request.staff", {"reference": reference}, part=part)
        payload["toCheck"] = bool(unconfirmed) and not by_link
        enqueue(conn, row["id"], "withdrawal.receipt",
                {**payload, "token": row["access_token"]}, part=part)
        # Whoever filled in the form, the buyer hears about it.
        if buyer and buyer.casefold() != email.casefold():
            enqueue(conn, row["id"], "withdrawal.receipt",
                    {**payload, "email": buyer, "token": row["access_token"]}, part=f"{part}:buyer")

    log.info("order %s: withdrawal recorded (statutory=%s, by order link=%s)",
             reference, statutory, by_link)
    return {
        "reference": reference, "submittedAt": stamp,
        "statement": statement, "statutory": statutory, "replay": False,
    }


def send_withdrawal_receipt(payload: dict) -> str | None:
    """
    Art. 138.a(4): confirm receipt on a durable medium, without undue delay,
    repeating the content of the notice and the date and time it was sent.
    """
    if not mailer.configured():
        log.warning(
            "order %s: WITHDRAWAL RECEIPT NOT SENT, mail is %s — the law wants "
            "this confirmation, so send it by hand until SMTP is configured",
            payload.get("reference"), mailer.describe(),
        )
        return None

    order = get_order(payload["reference"], payload["token"])
    if order is None:
        log.error("order %s vanished before its withdrawal receipt", payload.get("reference"))
        return None

    subject, text, html_body = documents.withdrawal_receipt(
        order, payload, payload.get("locale", "en")
    )
    try:
        mailer.send(payload["email"], subject, text, html_body)
    except mailer.MailError as exc:
        return f"mail: {exc}"
    return None


# --------------------------------------------------------------------------
# Outbox worker
# --------------------------------------------------------------------------


class GiveUp(str):
    """An error no retry will fix. The event stays in the outbox for a person."""


def push_event(row: sqlite3.Row) -> str | None:
    """Send one event to the ERP. Returns an error string, or None on success."""
    payload = json.loads(row["payload"])
    try:
        if row["kind"] == "order.created":
            erp_call("POST", "/sales-orders", payload)
        elif row["kind"] == "order.confirmation":
            return send_confirmation(payload)
        elif row["kind"] in ("request.received", "request.declined", "request.lapsed"):
            return send_request_mail(row["kind"], payload)
        elif row["kind"] == "request.staff":
            return send_staff_mail(payload)
        elif row["kind"] == "document.mail":
            return send_document(payload)
        elif row["kind"] == "order.withdrawn":
            erp_call("POST", "/sales-order-withdrawals", payload)
        elif row["kind"] == "withdrawal.receipt":
            return send_withdrawal_receipt(payload)
        elif row["kind"] == "shipment.sent":
            return send_shipped(payload)
        elif row["kind"] == "order.paid":
            erp_call("POST", "/sales-order-payments", payload)
        elif row["kind"] == "payment.receipt":
            return send_payment_receipt(payload)
        else:
            log.warning("no ERP mapping for event %s — leaving it queued", row["kind"])
            return f"unmapped event kind {row['kind']}"
    except ErpError as exc:
        # The ERP's rule for payments: 409 = known id with other content,
        # 422 = bad body or a sandbox payment. Sending it again changes nothing.
        if row["kind"] == "order.paid" and exc.status in (409, 422):
            return GiveUp(exc)
        return str(exc)
    return None


def catalogue_title(sku: str, lang: str) -> str | None:
    """The product's name in the document's language, from the catalogue."""
    item = CATALOGUE.get(sku) if CATALOGUE else None
    if not item:
        return None
    return item.get({"zh": "titleZh", "sl": "titleSl"}.get(lang, "title")) or item.get("title")


def send_confirmation(payload: dict) -> str | None:
    """
    Mail the customer their order. Returns an error string to retry, or None.

    With mail switched off this is not an error and not a retry: the order is
    recorded and has reached the ERP, and queueing a year of confirmations to
    fire the day someone sets SMTP_USER would be worse than not sending them.
    It is logged loudly instead.
    """
    if not mailer.configured():
        log.warning(
            "order %s: confirmation NOT sent, mail is %s",
            payload.get("reference"), mailer.describe(),
        )
        return None

    order = get_order(payload["reference"], payload["token"])
    if order is None:
        log.error("order %s vanished before its confirmation", payload.get("reference"))
        return None

    if order["status"] in ("cancelled", "withdrawn"):
        return None     # it ended before we confirmed it: do not accept it now

    paper, pdf = None, None
    if ERP_DOCUMENTS:
        paper = current_proforma(payload["reference"])
        if paper is None:
            return "the ERP has no valid proforma for this order"
        pdf = document_pdf(paper)

    subject, text, html_body = documents.confirmation_email(
        order, payload.get("locale", "en"), payload.get("token", ""), catalogue_title,
        by_card=order["payment"]["canPayByCard"],
        terms=terms_text(order["termsVersion"], payload.get("locale", "en")),
    )
    try:
        mailer.send(payload["email"], subject, text, html_body, pdf=pdf)
    except mailer.MailError as exc:
        return f"mail: {exc}"
    if paper is not None:
        _document_mailed(paper)
    return None


def current_proforma(reference: str) -> sqlite3.Row | None:
    """The proforma of this order that is valid now, or None."""
    with connect() as conn:
        return conn.execute(
            "SELECT d.* FROM order_documents d JOIN orders o ON o.id = d.order_id"
            " WHERE o.reference = ? AND d.kind = 'proforma' AND NOT d.cancelled"
            " ORDER BY d.issued_at DESC LIMIT 1", (reference,)).fetchone()


def document_pdf(paper: sqlite3.Row) -> tuple[str, bytes]:
    """(file name, bytes) of an ERP document. Raises ErpError."""
    data = erp_call("GET", f"/documents/{urllib.parse.quote(paper['erp_id'], safe='')}/pdf",
                    raw_pdf=True)
    return re.sub(r"[^A-Za-z0-9._-]+", "-", paper["number"]) + ".pdf", data


def _document_mailed(paper: sqlite3.Row) -> None:
    with connect() as conn:
        conn.execute("UPDATE order_documents SET mailed_at = ? WHERE order_id = ? AND erp_id = ?",
                     (now_iso(), paper["order_id"], paper["erp_id"]))


def send_document(payload: dict) -> str | None:
    """Mail one ERP document to the buyer. None, or an error to retry."""
    if not mailer.configured():
        log.error("order %s: %s NOT sent, mail is %s", payload.get("reference"),
                  payload.get("documentId"), mailer.describe())
        return "mail is off"    # an invoice has to arrive one day: keep it queued
    order = get_order(payload["reference"], payload["token"])
    with connect() as conn:
        paper = conn.execute(
            "SELECT d.* FROM order_documents d JOIN orders o ON o.id = d.order_id"
            " WHERE o.reference = ? AND d.erp_id = ?",
            (payload["reference"], payload["documentId"])).fetchone()
    if order is None or paper is None or paper["cancelled"] or paper["mailed_at"]:
        return None
    if paper["kind"] == "proforma" and order["status"] != "awaiting_payment":
        return None     # paid by card meanwhile, or ended: nobody should pay it
    pdf = document_pdf(paper)
    try:
        mailer.send(payload["email"], *documents.document_email(
            order, paper["kind"], paper["number"], payload.get("locale", "en"),
            payload["token"]), pdf=pdf)
    except mailer.MailError as exc:
        return f"mail: {exc}"
    _document_mailed(paper)
    return None


def send_request_mail(kind: str, payload: dict) -> str | None:
    """Tell the buyer that sales is looking at the order, or has declined it."""
    if not mailer.configured():
        log.warning("order %s: %s mail NOT sent, mail is %s",
                    payload.get("reference"), kind, mailer.describe())
        return None
    order = get_order(payload["reference"], payload["token"])
    if order is None:
        log.error("order %s vanished before its %s mail", payload.get("reference"), kind)
        return None
    try:
        mailer.send(payload["email"], *documents.request_email(
            order, payload.get("locale", "en"), payload["token"],
            kind=kind.partition(".")[2], reason=payload.get("reason", ""),
            title_for=catalogue_title))
    except mailer.MailError as exc:
        return f"mail: {exc}"
    return None


def send_staff_mail(payload: dict) -> str | None:
    """Ask sales to confirm or decline a held order."""
    if not mailer.configured():
        log.error("order %s WAITS FOR SALES and nobody was told, mail is %s",
                  payload.get("reference"), mailer.describe())
        return None
    with connect() as conn:
        row = conn.execute("SELECT * FROM orders WHERE reference = ?",
                           (payload["reference"],)).fetchone()
    if row is None or row["status"] != "awaiting_confirmation":
        return None
    link = (f"{documents.SITE_URL}/api/shop/staff/orders/{row['reference']}"
            f"?key={row['staff_key']}")
    try:
        mailer.send(STAFF_MAIL, *documents.staff_email(
            get_order(row["reference"], row["access_token"]), link,
            notices(row["reference"])), bcc=False)
    except mailer.MailError as exc:
        return f"mail: {exc}"
    return None


def send_payment_receipt(payload: dict) -> str | None:
    """Tell the customer the money arrived. None, or an error to retry."""
    if not mailer.configured():
        log.warning("order %s: payment mail NOT sent, mail is %s",
                    payload.get("reference"), mailer.describe())
        return None
    order = get_order(payload["reference"], payload["token"])
    if order is None:
        log.error("order %s vanished before its payment mail", payload.get("reference"))
        return None
    subject, text, html_body = documents.payment_email(
        order, payload.get("locale", "en"), payload["token"]
    )
    try:
        mailer.send(payload["email"], subject, text, html_body)
    except mailer.MailError as exc:
        return f"mail: {exc}"
    return None


def send_shipped(payload: dict) -> str | None:
    """Tell the customer the parcel is with the courier. None, or an error to retry."""
    if not mailer.configured():
        log.warning("order %s: 'shipped' mail NOT sent, mail is %s",
                    payload.get("reference"), mailer.describe())
        return None
    order = get_order(payload["reference"], payload["token"])
    if order is None:
        log.error("order %s vanished before its 'shipped' mail", payload.get("reference"))
        return None
    subject, text, html_body = documents.shipped_email(
        order, payload["shipment"], payload.get("locale", "en"), payload["token"]
    )
    try:
        mailer.send(payload["email"], subject, text, html_body)
    except mailer.MailError as exc:
        return f"mail: {exc}"
    return None


# --------------------------------------------------------------------------
# Shipments: read back from the ERP
# --------------------------------------------------------------------------
#
# The ERP books the parcel, prints the label and follows it. The shop asks how
# it is going and shows the customer the answer. It asks, rather than being
# told, because that needs no second key and no door into this service.

SHIPMENT_STATUSES = ("preparing", "handed_over", "delivered", "exception", "cancelled")


def _https_or_none(value: object) -> str | None:
    """The link goes into a page and a mail, so only a plain https one passes."""
    url = str(value or "").strip()
    return url if url.startswith("https://") and len(url) <= 500 else None


def record_shipments(reference: str, shipments: list[dict]) -> None:
    """Store what the ERP said about one order; mail the customer on hand-over."""
    with connect() as conn:
        order = conn.execute(
            "SELECT * FROM orders WHERE reference = ?", (reference,)
        ).fetchone()
        if order is None:
            return
        customer = json.loads(order["customer"])
        for item in shipments:
            erp_id, status = str(item.get("id") or ""), item.get("status")
            if not erp_id or status not in SHIPMENT_STATUSES:
                log.warning("order %s: ignoring a shipment with id %r, status %r",
                            reference, item.get("id"), status)
                continue
            row = {
                "carrier": item.get("carrier"), "service": item.get("service"),
                "trackingNo": item.get("trackingNo"),
                "trackingUrl": _https_or_none(item.get("trackingUrl")),
                "status": status,
                "handedOverAt": item.get("handedOverAt"),
                "deliveredAt": item.get("deliveredAt"),
            }
            conn.execute(
                """INSERT INTO order_shipments (order_id, erp_id, carrier, service,
                       tracking_no, tracking_url, status, handed_over_at, delivered_at,
                       updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                   ON CONFLICT(order_id, erp_id) DO UPDATE SET
                       carrier = excluded.carrier, service = excluded.service,
                       tracking_no = excluded.tracking_no,
                       tracking_url = excluded.tracking_url, status = excluded.status,
                       handed_over_at = excluded.handed_over_at,
                       delivered_at = excluded.delivered_at,
                       updated_at = excluded.updated_at""",
                (order["id"], erp_id, *row.values(), now_iso()),
            )
            # Only the hand-over itself: a printed label or a tracking number
            # is not a parcel on its way (spec §5, §6). The outbox key makes
            # it one mail per parcel, however often the ERP is asked.
            if status == "handed_over":
                enqueue(conn, order["id"], "shipment.sent",
                        {"reference": reference, "token": order["access_token"],
                         "email": customer.get("email"),
                         "locale": str(customer.get("locale") or "en"),
                         "shipment": row},
                        part=erp_id)

        states = [r["status"] for r in conn.execute(
            "SELECT status FROM order_shipments WHERE order_id = ? AND status != 'cancelled'",
            (order["id"],),
        )]
        new = None
        if states and all(x == "delivered" for x in states):
            new = "delivered"
        elif any(x in ("handed_over", "delivered") for x in states):
            new = "shipped"
        # A withdrawal or a cancellation is a legal fact; a courier scan does
        # not undo it.
        if new and order["status"] not in (new, "withdrawn", "cancelled"):
            conn.execute("UPDATE orders SET status = ?, updated_at = ? WHERE id = ?",
                         (new, now_iso(), order["id"]))


# What the ERP issues besides the proforma, and we mail to the buyer. "advance" is
# the invoice for a payment received before the supply.
ERP_PAPERS = ("commercial", "credit_note", "advance", "advance_credit")


def record_documents(reference: str, answer: dict) -> None:
    """Store what the ERP has issued for one order, and act on it once.

    The first proforma sends our confirmation, a paid one pays the order, every
    paper of ERP_PAPERS is mailed. Kinds we do not know are left alone."""
    with connect() as conn:
        conn.execute("BEGIN IMMEDIATE")
        order = conn.execute("SELECT * FROM orders WHERE reference = ?", (reference,)).fetchone()
        if order is None:
            return
        customer = json.loads(order["customer"])
        mail = {"reference": reference, "token": order["access_token"],
                "email": customer.get("email"), "locale": str(customer.get("locale") or "en")}

        proforma = answer.get("proforma") or None
        if proforma and (proforma.get("grossCents"), proforma.get("currency")) != (
                order["gross_cents"], order["currency"]):
            # The buyer agreed to one total. A paper that asks for another one
            # does not go out, and does not pay the order.
            log.error("order %s: proforma %s is for %s %s, the order is for %s. NOT used",
                      reference, proforma.get("number"), proforma.get("grossCents"),
                      proforma.get("currency"), order["gross_cents"])
            proforma = None
        papers = [{**proforma, "kind": "proforma", "cancelled": False}] if proforma else []
        papers += [i for i in answer.get("invoices") or []
                   if i.get("kind") in ERP_PAPERS]
        for p in papers:
            conn.execute(
                """INSERT INTO order_documents (order_id, erp_id, kind, number, issued_at,
                       valid_until, gross_cents, cancelled, paid_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                   ON CONFLICT(order_id, erp_id) DO UPDATE SET
                       number = excluded.number, issued_at = excluded.issued_at,
                       valid_until = excluded.valid_until, gross_cents = excluded.gross_cents,
                       cancelled = excluded.cancelled, paid_at = excluded.paid_at""",
                (order["id"], str(p["id"]), p["kind"], str(p["number"]), p.get("issuedAt"),
                 p.get("validUntil"), p["grossCents"], int(bool(p.get("cancelled"))),
                 p.get("paidAt") if p["kind"] == "proforma" else None))
            if p["kind"] != "proforma" and not p.get("cancelled"):
                enqueue(conn, order["id"], "document.mail",
                        {**mail, "documentId": str(p["id"])}, part=str(p["id"]))
        # The ERP names only the valid proforma: any other we know is dead.
        conn.execute(
            "UPDATE order_documents SET cancelled = 1 WHERE order_id = ? AND kind = 'proforma'"
            " AND erp_id != ?", (order["id"], str(proforma["id"]) if proforma else ""))

        paid_at = (proforma or {}).get("paidAt")
        by_card = conn.execute("SELECT 1 FROM payments WHERE order_id = ? AND state = 'completed'",
                               (order["id"],)).fetchone()
        if order["status"] == "awaiting_payment" and proforma:
            if not order["confirmed_at"]:
                enqueue(conn, order["id"], "order.confirmation", mail)
            elif paid_at:
                conn.execute("UPDATE orders SET status = 'paid', updated_at = ? WHERE id = ?",
                             (now_iso(), order["id"]))
                enqueue(conn, order["id"], "payment.receipt", mail, part=f"erp-{proforma['id']}")
                log.info("order %s is paid by bank transfer", reference)
            elif not conn.execute(
                "SELECT mailed_at FROM order_documents WHERE order_id = ? AND erp_id = ?",
                (order["id"], str(proforma["id"]))).fetchone()["mailed_at"]:
                # It replaces the one that came with the confirmation.
                enqueue(conn, order["id"], "document.mail",
                        {**mail, "documentId": str(proforma["id"])}, part=str(proforma["id"]))
        elif order["status"] == "paid" and not by_card and not paid_at:
            conn.execute("UPDATE orders SET status = 'awaiting_payment', updated_at = ?"
                         " WHERE id = ?", (now_iso(), order["id"]))
            log.error("order %s: the ERP took the payment back, it is unpaid again", reference)


def poll_documents_once() -> int:
    """Ask the ERP what it has issued. Ended orders too: a credit note comes late."""
    since = (datetime.now(timezone.utc) - timedelta(days=SHIPMENT_WATCH_DAYS)).isoformat(
        timespec="seconds")
    with connect() as conn:
        refs = [r["reference"] for r in conn.execute(
            """SELECT o.reference FROM orders o WHERE o.created_at >= ?
               AND EXISTS (SELECT 1 FROM outbox e WHERE e.order_id = o.id
                           AND e.kind = 'order.created' AND e.done_at IS NOT NULL)
               ORDER BY o.id""", (since,))]
    for start in range(0, len(refs), 100):
        chunk = refs[start:start + 100]
        query = urllib.parse.urlencode([("reference", r) for r in chunk])
        rows = erp_call("GET", f"/order-documents?{query}")
        for row in rows if isinstance(rows, list) else []:
            if row.get("reference") not in chunk:
                continue
            try:
                record_documents(row["reference"], row)
            except (KeyError, TypeError, ValueError, sqlite3.IntegrityError) as exc:
                # One unreadable answer must not hide the others.
                log.error("order %s: unreadable documents from the ERP: %r",
                          row["reference"], exc)
    return len(refs)


def poll_shipments_once() -> int:
    """Ask the ERP about every order still under way. Returns how many were asked."""
    since = (datetime.now(timezone.utc) - timedelta(days=SHIPMENT_WATCH_DAYS)).isoformat(
        timespec="seconds")
    with connect() as conn:
        refs = [r["reference"] for r in conn.execute(
            """SELECT o.reference FROM orders o
               WHERE o.created_at >= ? AND o.status NOT IN ('delivered', 'cancelled')
                 AND EXISTS (SELECT 1 FROM outbox e WHERE e.order_id = o.id
                             AND e.kind = 'order.created' AND e.done_at IS NOT NULL)
                 AND (o.status != 'withdrawn' OR EXISTS (
                      SELECT 1 FROM order_shipments s WHERE s.order_id = o.id
                      AND s.status NOT IN ('delivered', 'cancelled')))
               ORDER BY o.id""",
            (since,),
        )]
    for start in range(0, len(refs), 100):
        chunk = refs[start:start + 100]
        query = urllib.parse.urlencode([("reference", r) for r in chunk])
        rows = erp_call("GET", f"/shipments?{query}")
        for row in rows if isinstance(rows, list) else []:
            if row.get("reference") in chunk:
                record_shipments(row["reference"], row.get("shipments") or [])
    return len(refs)


def shipment_loop(stop: threading.Event) -> None:
    while not stop.wait(SHIPMENT_INTERVAL):
        try:
            poll_shipments_once()
        except ErpError as exc:
            log.warning("shipment status not refreshed: %s", exc)
        except Exception:  # never let the worker thread die
            log.exception("shipment poll failed")
        if not ERP_DOCUMENTS:
            continue
        try:
            poll_documents_once()
        except ErpError as exc:
            log.warning("documents not refreshed: %s", exc)
        except Exception:  # never let the worker thread die
            log.exception("document poll failed")


_in_flight: set[int] = set()
_in_flight_lock = threading.Lock()


def run_outbox_once() -> int:
    """Push every event that is due. Returns how many succeeded.

    The background sweep and the request that queued an event may both be here
    at once. Each event is claimed first, so that one mail never goes out twice."""
    sent = 0
    with connect() as conn:
        due = conn.execute(
            "SELECT id FROM outbox WHERE done_at IS NULL AND next_try_at <= ?"
            " AND attempts < ? ORDER BY next_try_at, id LIMIT 50",
            (time.time(), OUTBOX_MAX_ATTEMPTS),
        ).fetchall()
        for (event_id,) in due:
            with _in_flight_lock:
                if event_id in _in_flight:
                    continue
                _in_flight.add(event_id)
            try:
                # The other thread may have dealt with it since the list was read.
                row = conn.execute(
                    "SELECT * FROM outbox WHERE id = ? AND done_at IS NULL"
                    " AND next_try_at <= ? AND attempts < ?",
                    (event_id, time.time(), OUTBOX_MAX_ATTEMPTS)).fetchone()
                if row is not None:
                    sent += _push_and_record(conn, row)
                conn.commit()   # a slow next event must not hold this one back
            finally:
                with _in_flight_lock:
                    _in_flight.discard(event_id)
    return sent


def _push_and_record(conn: sqlite3.Connection, row: sqlite3.Row) -> int:
    """Push one claimed event and write down how it went. 1 when it succeeded."""
    try:
        error = push_event(row)
    except Exception as exc:
        # Counted like any other failed attempt. Let through, it would end the
        # sweep here, today and every time after, and no later order would
        # reach the ERP or its buyer.
        log.exception("outbox %s broke", row["event_key"])
        error = f"{type(exc).__name__}: {exc}"
    if error is None:
        conn.execute("UPDATE outbox SET done_at = ?, last_error = NULL WHERE id = ?",
                     (now_iso(), row["id"]))
        if row["kind"] == "order.confirmation" and mailer.configured():
            conn.execute(
                "UPDATE orders SET confirmed_at = ? WHERE id = ? AND confirmed_at IS NULL"
                " AND status = 'awaiting_payment'", (now_iso(), row["order_id"]))
        return 1
    attempts = row["attempts"] + 1
    if isinstance(error, GiveUp):
        attempts = OUTBOX_MAX_ATTEMPTS
        log.error("outbox %s refused for good, a person has to look: %s",
                  row["event_key"], error)
    # Exponential backoff, capped at an hour.
    delay = min(3600, 10 * (2 ** min(attempts, 8)))
    conn.execute(
        "UPDATE outbox SET attempts = ?, next_try_at = ?, last_error = ? WHERE id = ?",
        (attempts, time.time() + delay, error[:500], row["id"]))
    log.warning("outbox %s attempt %d failed, retrying in %ds: %s",
                row["event_key"], attempts, delay, error)
    return 0


# How long a request waits for the mails and the ERP hand-off it has queued.
# They usually take a second or two and are done before the answer, so that the
# buyer can go straight on to the card. nginx gives up after 30 seconds.
HAND_ON_WAIT = 8.0


def hand_on() -> None:
    """Send what this request has queued, without letting it wait for long.

    The order is recorded by now. A slow mail server or a sweep that fails must
    not turn it into an error page; the sending goes on behind the answer."""
    def sweep() -> None:
        try:
            run_outbox_once()
        except Exception:
            log.exception("outbox sweep failed")

    worker = threading.Thread(target=sweep, daemon=True)
    worker.start()
    worker.join(HAND_ON_WAIT)


def outbox_loop(stop: threading.Event) -> None:
    while not stop.wait(OUTBOX_INTERVAL):
        try:
            lapse_held_once()
            run_outbox_once()
        except Exception:  # never let the worker thread die
            log.exception("outbox sweep failed")


# --------------------------------------------------------------------------
# HTTP
# --------------------------------------------------------------------------


class ShopHandler(BaseHTTPRequestHandler):
    server_version = "motres-shop/1.0"
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt: str, *args) -> None:  # noqa: A003
        # An order link carries the key that opens the order: not for the log.
        log.info("%s %s", self.address_string(),
                 re.sub(r"([?&](?:token|key)=)[^&\s\"]+", r"\1...", fmt % args))

    # -- helpers ----------------------------------------------------------
    def _cors(self) -> None:
        origin = self.headers.get("Origin", "")
        if origin in ALLOWED_ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")

    def _send(self, code: int, body: dict) -> None:
        raw = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self._cors()
        self.end_headers()
        self.wfile.write(raw)

    def _send_html(self, code: int, body: str) -> None:
        raw = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        # A document addressed to one person, reachable only with their token.
        self.send_header("Cache-Control", "private, no-store")
        self.send_header("X-Robots-Tag", "noindex, nofollow")
        self.send_header("Referrer-Policy", "no-referrer")
        self._cors()
        self.end_headers()
        self.wfile.write(raw)

    def _read_json(self) -> dict:
        # A page of somebody else can send a form here, but not this type.
        if self.headers.get_content_type() != "application/json":
            raise Invalid("the body has to be application/json")
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            raise Invalid("bad Content-Length") from None
        if length <= 0:
            raise Invalid("empty body")
        if length > MAX_BODY_BYTES:
            raise Invalid("body too large")
        try:
            body = json.loads(self.rfile.read(length))
        except ValueError:
            raise Invalid("body is not valid JSON") from None
        if not isinstance(body, dict):
            raise Invalid("the body has to be a JSON object")
        # Half an emoji, from a text cut in the wrong place, fits neither the
        # database nor a mail. Replace it instead of failing the whole order.
        return json.loads(json.dumps(body, ensure_ascii=False).encode("utf-8", "replace"))

    def _read_form(self) -> dict:
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            raise Invalid("bad Content-Length") from None
        if not 0 < length <= MAX_BODY_BYTES:
            raise Invalid("bad body")
        fields = urllib.parse.parse_qs(self.rfile.read(length).decode("utf-8", "replace"))
        return {k: v[0] for k, v in fields.items()}

    def _send_document(self, order: dict | None, erp_id: str | None) -> None:
        """One paper of this order, fetched from the ERP: only one we have mailed."""
        if order is None or erp_id not in [d["id"] for d in order["documents"]]:
            self._send(404, {"error": "not found"})
            return
        with connect() as conn:
            paper = conn.execute(
                "SELECT d.* FROM order_documents d JOIN orders o ON o.id = d.order_id"
                " WHERE o.reference = ? AND d.erp_id = ?",
                (order["reference"], erp_id)).fetchone()
        try:
            name, data = document_pdf(paper)
        except ErpError as exc:
            log.warning("order %s: document not fetched: %s", order["reference"], exc)
            self._send(503, {"error": "the document cannot be opened right now"})
            return
        self.send_response(200)
        self.send_header("Content-Type", "application/pdf")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Content-Disposition", f'inline; filename="{name}"')
        self.send_header("Cache-Control", "private, no-store")
        self.send_header("X-Robots-Tag", "noindex, nofollow")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(data)

    def _staff_page(self, reference: str, key: str) -> None:
        row = staff_order(reference, key)
        if row is None:
            self._send(404, {"error": "not found"})
            return
        self._send_html(200, documents.staff_page(
            get_order(reference, row["access_token"]), key, in_erp=ERP_DOCUMENTS,
            notices=notices(reference)))

    # -- routes -----------------------------------------------------------
    def do_OPTIONS(self) -> None:  # noqa: N802
        self.send_response(204)
        self._cors()
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Max-Age", "600")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self) -> None:  # noqa: N802
        try:
            self._get()
        except (BrokenPipeError, ConnectionResetError):
            pass    # the visitor has left
        except Exception:
            log.exception("unhandled error on %s", self.path.partition("?")[0])
            self._send(500, {"error": "internal error"})

    def _get(self) -> None:
        path, _, query = self.path.partition("?")
        path = path.rstrip("/") or "/"

        if path == "/api/shop/health":
            self._send(200, {
                "ok": True,
                "signInAvailable": sso_available(),
                "mail": mailer.describe(),
                "bankDetails": documents.bank_configured(),
                "cardPayments": revolut.configured(),
                "ordersOpen": ORDERS_OPEN,
                "erpDocuments": ERP_DOCUMENTS,
                "sellsToConsumers": SELL_TO_CONSUMERS,
                "termsVersion": TERMS_VERSION,
            })
            return

        if path == "/api/shop/me":
            token = bearer_of(self.headers)
            if not token:
                self._send(200, {"signedIn": False, "signInAvailable": sso_available()})
                return
            try:
                self._send(200, {"signedIn": True, "account": identity_from_token(token)})
            except AuthError as exc:
                self._send(401, {"error": str(exc)})
            return

        if path == "/api/shop/stock":
            CATALOGUE.reload()
            self._send(200, {"items": stock_view(), "ordersOpen": ORDERS_OPEN})
            return

        if path == "/api/shop/catalogue":
            CATALOGUE.reload()
            self._send(200, {"items": CATALOGUE.all()})
            return

        if path.startswith("/api/shop/orders/") and path.endswith("/proforma"):
            reference = urllib.parse.unquote(
                path[len("/api/shop/orders/"):-len("/proforma")]
            )
            query = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            token = (query.get("token") or [""])[0]
            lang = (query.get("lang") or ["en"])[0]
            order = get_order(reference, token)
            # Before sales has confirmed there is nothing to pay.
            if order is None or (order["termsVersion"] and not order["confirmedAt"]):
                self._send(404, {"error": "not found"})
                return
            if ERP_DOCUMENTS:
                paper = next((d for d in order["documents"] if d["kind"] == "proforma"), None)
                self._send_document(order, paper and paper["id"])
                return
            self._send_html(200, documents.proforma_html(order, lang, catalogue_title))
            return

        found = re.fullmatch(r"/api/shop/orders/([^/]+)/documents/([^/]+)", path)
        if found:
            reference, erp_id = map(urllib.parse.unquote, found.groups())
            token = (urllib.parse.parse_qs(query).get("token") or [""])[0]
            self._send_document(get_order(reference, token), erp_id)
            return

        if path.startswith("/api/shop/staff/orders/"):
            self._staff_page(path.rsplit("/", 1)[-1],
                             (urllib.parse.parse_qs(query).get("key") or [""])[0])
            return

        if path.startswith("/api/shop/orders/"):
            reference = path.rsplit("/", 1)[-1]
            params = urllib.parse.parse_qs(query)
            token = (params.get("token") or [""])[0]
            refresh_for_view(reference, token)
            order = get_order(reference, token)
            if order is None:
                # Same answer for "no such order" and "wrong token".
                self._send(404, {"error": "not found"})
                return
            self._send(200, order)
            return

        self._send(404, {"error": "not found"})

    def do_POST(self) -> None:  # noqa: N802
        path = self.path.partition("?")[0].rstrip("/") or "/"
        # Browsers name the page a POST comes from. The staff form has a key of
        # its own, and its page sends no address on purpose.
        origin = self.headers.get("Origin")
        if origin and origin not in ALLOWED_ORIGINS and not path.startswith("/api/shop/staff/"):
            self._send(403, {"error": "not allowed from this page"})
            return
        try:
            if path == "/api/shop/quote":
                self._send(200, build_quote(self._read_json()))
                return
            if path.startswith("/api/shop/staff/orders/"):
                form = self._read_form()
                reference = path.rsplit("/", 1)[-1]
                key = form.get("key", "")
                if form.get("decision") in ("confirm", "decline"):
                    decide_order(reference, key, form["decision"] == "confirm",
                                 _text(form.get("reason"), 1000), form.get("seen", ""))
                    hand_on()
                self._staff_page(reference, key)
                return
            if path == "/api/shop/withdrawals":
                result = record_withdrawal(self._read_json())
                hand_on()
                self._send(201, result)
                return
            if path.startswith("/api/shop/orders/") and path.endswith("/pay"):
                reference = urllib.parse.unquote(path[len("/api/shop/orders/"):-len("/pay")])
                result = start_payment(reference, str(self._read_json().get("token") or ""))
                if result is None:
                    self._send(404, {"error": "not found"})
                    return
                self._send(200, result)
                return
            if path == "/api/shop/orders":
                body = self._read_json()
                token = bearer_of(self.headers)
                # A token that is present but unusable stops the order. Falling
                # back to a guest order would attach the purchase to whatever
                # address the body happened to carry.
                identity = identity_from_token(token) if token else None
                result = create_order(body, identity)
                hand_on()
                self._send(201, result)
                return
        except AuthError as exc:
            self._send(401, {"error": str(exc)})
            return
        except Invalid as exc:
            self._send(400, {"error": str(exc)})
            return
        except PriceChanged as exc:
            self._send(409, {"error": str(exc), "quote": exc.quote})
            return
        except PaymentUnavailable:
            self._send(503, {"error": "card payment is not available right now"})
            return
        except Exception:
            log.exception("unhandled error on %s", path)
            self._send(500, {"error": "internal error"})
            return

        self._send(404, {"error": "not found"})


# --------------------------------------------------------------------------


def main() -> None:
    logging.basicConfig(
        level=os.environ.get("LOG_LEVEL", "INFO"),
        format="%(asctime)s %(levelname)s %(name)s %(message)s",
    )
    global CATALOGUE
    CATALOGUE = Catalogue(CATALOGUE_PATH)
    init_db()
    load_terms()

    global ORDERS_OPEN
    if ORDERS_OPEN and not mailer.configured():
        log.error("orders stay CLOSED: they are confirmed by e-mail, and mail is %s",
                  mailer.describe())
        ORDERS_OPEN = False
    if not ERP_BASE_URL:
        log.warning("ERP_BASE_URL is not set — events will queue until it is")
        if ERP_DOCUMENTS:
            log.error("ERP_DOCUMENTS is on without an ERP: no order will be confirmed")
    if OSS_ACTIVE and not DESTINATION_RATES_BP:
        log.error("OSS_ACTIVE is on but no destination rates are configured")

    stop = threading.Event()
    worker = threading.Thread(target=outbox_loop, args=(stop,), daemon=True)
    worker.start()
    if ERP_BASE_URL:
        threading.Thread(target=shipment_loop, args=(stop,), daemon=True).start()
    if revolut.configured():
        log.info("card payments are on: %s", revolut.BASE_URL)
        threading.Thread(target=payment_loop, args=(stop,), daemon=True).start()

    server = ThreadingHTTPServer(("127.0.0.1", PORT), ShopHandler)
    log.info("shop service listening on 127.0.0.1:%d", PORT)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        stop.set()
        server.server_close()


if __name__ == "__main__":
    main()
