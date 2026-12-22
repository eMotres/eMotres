#!/usr/bin/env python3
"""
Walks the whole purchase path against a running dev stack and says, line by
line, what happened.

    python dev_stack.py          # in one terminal
    python acceptance.py         # in another

The unit tests prove each piece in isolation with the rest faked out. This
proves the pieces are actually wired to each other: a real HTTP request to the
real service, which calls the carrier, the VAT check and the ERP, and writes a
real database. Every check that touches money states the number it expects, so
a drift shows up as a diff rather than as a green tick.

It is deliberately readable top to bottom: this is the thing to run before
turning the shop on, and the thing to re-run after touching anything in it.
"""

import json
import os
import sys

# The output carries euro signs and Chinese; a Windows console defaults to
# cp1252 and would abort on the first one.
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
import time
import urllib.error
import urllib.request

BASE = os.environ.get("SHOP_BASE", "http://127.0.0.1:8099/api/shop")
ERP = os.environ.get("ERP_BASE", "http://127.0.0.1:8098")
SKU = "CIANO14 40_12"
SECOND_SKU = "CIANO14 40_20"
# Any motor in the catalogue that is not sold online. The shop must say so
# rather than invent a price for it.
QUOTE_ONLY_SKU = "CIANO42 150_30"

PASS, FAIL = [], []
RUN = str(int(time.time()))


# --------------------------------------------------------------------------


def http(method, url, body=None, expect=200):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(
        url, data=data, method=method,
        headers={"Content-Type": "application/json"} if data else {},
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as res:
            raw = res.read()
            status = res.status
    except urllib.error.HTTPError as exc:
        raw, status = exc.read(), exc.code
    except OSError as exc:
        print(f"\n  cannot reach {url}: {exc}\n  Is dev_stack.py running?")
        sys.exit(2)
    try:
        parsed = json.loads(raw)
    except ValueError:
        parsed = raw.decode("utf-8", "replace")
    if expect is not None and status != expect:
        raise AssertionError(f"{method} {url} answered {status}, wanted {expect}: {parsed}")
    return parsed


def check(name, condition, detail=""):
    (PASS if condition else FAIL).append(name)
    print(f"  {'ok  ' if condition else 'FAIL'}  {name}{('  — ' + detail) if detail else ''}")


def eur(cents):
    return f"€{cents / 100:.2f}"


def cart(country="SI", postcode="1000", city="Ljubljana", kind="consumer",
         vat_id=None, qty=1, sku=SKU):
    body = {
        "lines": [{"sku": sku, "quantity": qty}],
        "destinationCountry": country, "destinationPostcode": postcode,
        "destinationCity": city, "customerType": kind,
    }
    if vat_id:
        body["vatId"] = vat_id
    return body


def customer(email="acceptance@example.com", locale="en", **extra):
    return {
        "email": email, "name": "Acceptance Buyer", "locale": locale,
        "phone": "+386 40 123 456",
        "address": {"line1": "Kotnikova ulica 34", "postcode": "1000",
                    "city": "Ljubljana", "country": "SI"},
        **extra,
    }


# --------------------------------------------------------------------------


def main():
    print("\n=== 1. the shop answers at all ===")
    health = http("GET", f"{BASE}/health")
    check("health is ok", health.get("ok") is True)
    print(f"        mail: {health.get('mail')} | bank details: {health.get('bankDetails')} "
          f"| sign-in: {health.get('signInAvailable')}")

    print("\n=== 2. the catalogue is the site's own ===")
    cat = http("GET", f"{BASE}/catalogue")
    skus = {i["sku"]: i for i in cat["items"]}
    check("the priced motor is there", SKU in skus)
    check("the second 40-series motor is there too", SECOND_SKU in skus)
    check("both 40-series motors are priced, and only those",
          sorted(i["sku"] for i in cat["items"] if i.get("priceNetEur")) == [SKU, SECOND_SKU],
          ", ".join(sorted(i["sku"] for i in cat["items"] if i.get("priceNetEur"))))
    check("the second one has a parcel too", bool(skus[SECOND_SKU].get("packaging")),
          str(skus[SECOND_SKU].get("packaging")))
    check("the first one has a parcel", bool(skus[SKU].get("packaging")),
          str(skus[SKU].get("packaging")))
    check("it carries a Chinese title", bool(skus[SKU].get("titleZh")),
          str(skus[SKU].get("titleZh")))

    print("\n=== 3. what a Slovenian consumer is charged ===")
    q = http("POST", f"{BASE}/quote", cart())
    check("goods are €100.00 net", q["netCents"] - q["shipping"]["netCents"] == 10000,
          eur(q["netCents"] - q["shipping"]["netCents"]))
    check("carriage is quoted, not guessed", q["shipping"]["netCents"] > 0,
          f"{q['shipping']['service']} {eur(q['shipping']['netCents'])} net")
    check("VAT is 22 %", q["vatTreatment"]["rateBp"] == 2200, q["vatTreatment"]["kind"])
    check("the total is the sum of its parts",
          q["netCents"] + q["vatCents"] == q["grossCents"],
          f"{eur(q['netCents'])} + {eur(q['vatCents'])} = {eur(q['grossCents'])}")
    check("it can be ordered", q["payable"] is True, str(q["blockers"]))

    print("\n=== 4. VAT across the border ===")
    de = http("POST", f"{BASE}/quote", cart(country="DE", postcode="10115", city="Berlin"))
    check("a German consumer still pays Slovenian VAT (under the threshold)",
          de["vatTreatment"]["rateBp"] == 2200, de["vatTreatment"]["kind"])

    biz = http("POST", f"{BASE}/quote",
               cart(country="DE", postcode="10115", city="Berlin",
                    kind="business", vat_id="DE123456789"))
    check("a German business with a valid VAT id pays none (reverse charge)",
          biz["vatCents"] == 0 and biz["vatTreatment"]["kind"] == "eu-business-reverse-charge",
          f"{eur(biz['vatCents'])} — {biz['vatTreatment']['kind']}")
    check("and the VAT id was actually checked, not believed",
          (biz.get("vatIdCheck") or {}).get("status") == "valid",
          str((biz.get("vatIdCheck") or {}).get("name")))

    liar = http("POST", f"{BASE}/quote",
                cart(country="DE", postcode="10115", city="Berlin",
                     kind="business", vat_id="DE999999999"))
    check("an invented VAT id is charged VAT", liar["vatCents"] > 0,
          f"{eur(liar['vatCents'])} — {liar['vatTreatment']['kind']}")

    print("\n=== 5. what the shop refuses to sell ===")
    export = http("POST", f"{BASE}/quote",
                  cart(country="US", postcode="94105", city="San Francisco"))
    check("an export is held for a human", export["payable"] is False,
          str(export["blockers"]))
    refused = http("POST", f"{BASE}/orders",
                   {"requestId": f"acc-export-{RUN}", **cart(country="US", postcode="94105",
                                                             city="San Francisco"),
                    "customer": customer()}, expect=400)
    check("and cannot be ordered anyway", "cannot be ordered" in str(refused.get("error")),
          str(refused.get("error")))

    quote_only = http("POST", f"{BASE}/quote", cart(sku=QUOTE_ONLY_SKU), expect=400)
    check("a motor with no online price says so instead of inventing one",
          "not sold online" in str(quote_only.get("error")), str(quote_only.get("error")))

    print("\n=== 6. placing the order ===")
    req_id = f"acc-order-{RUN}"
    body = {"requestId": req_id, **cart(qty=2), "customer": customer()}
    created = http("POST", f"{BASE}/orders", body, expect=201)
    ref, token = created["reference"], created["accessToken"]
    check("an order is created", bool(ref) and created["replay"] is False, ref)

    again = http("POST", f"{BASE}/orders", body, expect=201)
    check("a double submit does NOT create a second order",
          again["reference"] == ref and again["replay"] is True)

    print("\n=== 7. the order as the customer sees it ===")
    order = http("GET", f"{BASE}/orders/{ref}?token={token}")
    lines_gross = sum(l["gross_cents"] for l in order["lines"])
    ship_gross = order["shipping"]["grossCents"]
    check("the lines and the carriage add up to the total",
          lines_gross + ship_gross == order["grossCents"],
          f"{eur(lines_gross)} + {eur(ship_gross)} = {eur(order['grossCents'])}")
    check("two motors were ordered, not one",
          sum(l["quantity"] for l in order["lines"]) == 2)
    check("nothing is marked paid", order["status"] == "awaiting_payment", order["status"])
    check("no withdrawal yet", order["withdrawal"] is None)

    http("GET", f"{BASE}/orders/{ref}?token=wrong-token", expect=404)
    check("the wrong token shows nothing", True)
    http("GET", f"{BASE}/orders/EM-000000-NOPE?token={token}", expect=404)
    check("an unknown reference answers the same way", True)

    print("\n=== 8. the paperwork ===")
    for lang, must in (("en", "Proforma invoice"), ("zh", "形式发票")):
        page = http("GET", f"{BASE}/orders/{ref}/proforma?token={token}&lang={lang}")
        check(f"the {lang} proforma renders", must in page)
        check(f"the {lang} proforma shows the real total", eur(order["grossCents"]) in page,
              eur(order["grossCents"]))
    en_page = http("GET", f"{BASE}/orders/{ref}/proforma?token={token}&lang=en")
    check("it says it is not a tax invoice", "not a tax invoice" in en_page)
    check("the payment reference is the order reference", ref in en_page)
    denied = http("GET", f"{BASE}/orders/{ref}/proforma?token=wrong&lang=en", expect=404)
    check("somebody else cannot read it", "not found" in str(denied))

    print("\n=== 9. the hand-off to the ERP ===")
    for _ in range(15):
        received = http("GET", f"{ERP}/received")
        if any(o.get("reference") == ref for o in received["orders"]):
            break
        time.sleep(1)
    erp_orders = [o for o in received["orders"] if o.get("reference") == ref
                  and "statement" not in o]
    check("the ERP got the order", len(erp_orders) == 1, f"{len(erp_orders)} event(s)")
    if erp_orders:
        e = erp_orders[0]
        check("with the same total the customer saw",
              e["grossCents"] == order["grossCents"], eur(e["grossCents"]))
        check("and the carriage as its own figure",
              e["shipping"]["netCents"] == order["shipping"]["netCents"],
              eur(e["shipping"]["netCents"]))

    print("\n=== 10. withdrawing from the contract ===")
    stranger = http("POST", f"{BASE}/withdrawals",
                    {"reference": ref, "name": "Someone Else",
                     "email": "stranger@example.com", "confirm": True}, expect=400)
    check("a stranger cannot cancel somebody's order",
          "could not match" in str(stranger.get("error")))

    unconfirmed = http("POST", f"{BASE}/withdrawals",
                       {"reference": ref, "token": token, "name": "Acceptance Buyer",
                        "email": "acceptance@example.com"}, expect=400)
    check("one click is not a withdrawal (art. 138.a needs the second step)",
          "confirmed" in str(unconfirmed.get("error")))

    wd = http("POST", f"{BASE}/withdrawals",
              {"reference": ref, "token": token, "name": "Acceptance Buyer",
               "email": "acceptance@example.com", "confirm": True}, expect=201)
    check("the withdrawal is recorded", wd["replay"] is False, wd["submittedAt"])
    check("it is the statutory one (a consumer bought it)", wd["statutory"] is True)
    check("the notice names the goods and the order",
          SKU in wd["statement"] and ref in wd["statement"])

    twice = http("POST", f"{BASE}/withdrawals",
                 {"reference": ref, "token": token, "name": "Acceptance Buyer",
                  "email": "acceptance@example.com", "confirm": True}, expect=201)
    check("clicking again does not move the timestamp",
          twice["submittedAt"] == wd["submittedAt"] and twice["replay"] is True)

    after = http("GET", f"{BASE}/orders/{ref}?token={token}")
    check("the order is now withdrawn", after["status"] == "withdrawn", after["status"])
    check("and carries the notice back to the customer",
          (after["withdrawal"] or {}).get("statement") == wd["statement"])

    for _ in range(15):
        received = http("GET", f"{ERP}/received")
        if any(o.get("reference") == ref and "statement" in o for o in received["orders"]):
            break
        time.sleep(1)
    wd_events = [o for o in received["orders"] if o.get("reference") == ref
                 and "statement" in o]
    check("the ERP was told to stop the order", len(wd_events) == 1)
    if wd_events:
        check("without the customer's access token", "token" not in wd_events[0],
              ", ".join(sorted(wd_events[0])))

    print("\n=== 10b. the other 40-series motor can actually be bought ===")
    second = http("POST", f"{BASE}/orders",
                  {"requestId": f"acc-40-20-{RUN}", **cart(sku=SECOND_SKU),
                   "customer": customer()}, expect=201)
    second_order = http("GET", f"{BASE}/orders/{second['reference']}"
                               f"?token={second['accessToken']}")
    check("the 40_20 orders at its own €150 net",
          second_order["lines"][0]["net_cents"] == 15000,
          eur(second_order["lines"][0]["net_cents"]))
    check("and its heavier parcel is still quoted",
          second_order["shipping"]["netCents"] > 0,
          eur(second_order["shipping"]["netCents"]))

    print("\n=== 10c. paying by card ===")
    pay = f"{BASE}/orders/{second['reference']}/pay"
    where = f"{BASE}/orders/{second['reference']}?token={second['accessToken']}"
    http("POST", pay, {"token": "wrong"}, expect=404)
    check("a stranger cannot open the payment page", True)
    first_page = http("POST", pay, {"token": second["accessToken"]})["checkoutUrl"]
    same_page = http("POST", pay, {"token": second["accessToken"]})["checkoutUrl"]
    check("two clicks open one payment page, not two", first_page == same_page)
    check("opening the page pays nothing",
          http("GET", where)["status"] == "awaiting_payment")
    try:        # the stand-in "pays", then redirects to a site that may be off
        urllib.request.urlopen(first_page, timeout=10).read()
    except OSError:
        pass
    for _ in range(15):
        paid = http("GET", where)
        if paid["status"] == "paid":
            break
        time.sleep(1)
    check("the order is paid once Revolut says so", paid["status"] == "paid",
          str(paid["payment"]))
    http("POST", pay, {"token": second["accessToken"]}, expect=400)
    check("a paid order cannot be paid again", True)
    for _ in range(15):
        events = [o for o in http("GET", f"{ERP}/received")["orders"]
                  if o.get("providerPaymentId") and o["reference"] == second["reference"]]
        if events:
            break
        time.sleep(1)
    check("the ERP is told once, with the full amount",
          len(events) == 1 and events[0]["amountCents"] == paid["grossCents"],
          eur(events[0]["amountCents"]) if events else "no event")

    print("\n=== 11. a Chinese customer, end to end ===")
    zh_body = {"requestId": f"acc-zh-{RUN}", **cart(),
               "customer": customer(locale="zh")}
    zh = http("POST", f"{BASE}/orders", zh_body, expect=201)
    zh_page = http("GET", f"{BASE}/orders/{zh['reference']}/proforma"
                          f"?token={zh['accessToken']}&lang=zh")
    check("the Chinese proforma names the motor in Chinese", "紧凑型高扭矩电机" in zh_page)
    check("and the country too", "斯洛文尼亚" in zh_page)
    zh_wd = http("POST", f"{BASE}/withdrawals",
                 {"reference": zh["reference"], "token": zh["accessToken"],
                  "name": "测试买家", "email": "acceptance@example.com",
                  "confirm": True}, expect=201)
    check("a Chinese buyer's own notice is written in Chinese",
          "本人特此通知" in zh_wd["statement"], zh_wd["statement"][:40])

    print("\n=== 12. a business buyer is told the truth ===")
    b_body = {"requestId": f"acc-biz-{RUN}",
              **cart(kind="business", vat_id="SI22399933"),
              "customer": customer(company="MOTRES d.o.o.", vatId="SI22399933")}
    biz_order = http("POST", f"{BASE}/orders", b_body, expect=201)
    biz_wd = http("POST", f"{BASE}/withdrawals",
                  {"reference": biz_order["reference"], "token": biz_order["accessToken"],
                   "name": "Acceptance Buyer", "email": "acceptance@example.com",
                   "confirm": True}, expect=201)
    check("no statutory 14 days are promised to a company",
          biz_wd["statutory"] is False)

    # ----------------------------------------------------------------------
    print("\n" + "=" * 70)
    print(f"  {len(PASS)} passed, {len(FAIL)} failed")
    if FAIL:
        for name in FAIL:
            print(f"    FAILED: {name}")
    print("=" * 70 + "\n")
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
