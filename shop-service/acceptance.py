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
import re
import sys

# The output carries euro signs and Chinese; a Windows console defaults to
# cp1252 and would abort on the first one.
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
import time
import urllib.error
import urllib.parse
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


def place(body, expect=201, **changes):
    """Place an order the way the checkout does: with the total it was shown."""
    total = http("POST", f"{BASE}/quote", body)["grossCents"]
    terms = http("GET", f"{BASE}/health")["termsVersion"]
    return http("POST", f"{BASE}/orders", {
        "agreedGrossCents": total, "businessDeclaration": True, "termsVersion": terms, **body, **changes}, expect=expect)


VAT_IDS = {"SI": "SI22399933", "DE": "DE123456789", "AT": "ATU12345678"}


def cart(country="SI", postcode="1000", city="Ljubljana", kind="business",
         vat_id=None, qty=1, sku=SKU, purpose="resale"):
    vat_id = VAT_IDS.get(country) if vat_id is None else vat_id
    body = {
        "lines": [{"sku": sku, "quantity": qty}],
        "destinationCountry": country, "destinationPostcode": postcode,
        "destinationCity": city, "customerType": kind, "purpose": purpose,
    }
    if vat_id:
        body["vatId"] = vat_id
    return body


def customer(email="acceptance@example.com", locale="en", **extra):
    return {
        "email": email, "name": "Acceptance Buyer", "locale": locale,
        "company": "Acceptance d.o.o.", "registrationNumber": "1234567",
        "application": "survey drone",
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

    print("\n=== 3. what a Slovenian company is charged ===")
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
    private = http("POST", f"{BASE}/quote", cart(kind="consumer"))
    check("a private person cannot buy", private["blockers"] == ["companies-only"],
          str(private["blockers"]))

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
    check("an invented VAT id cannot order", liar["blockers"] == ["vat-id-invalid"],
          str(liar["blockers"]))

    print("\n=== 5. what the shop refuses to sell ===")
    export = http("POST", f"{BASE}/quote",
                  cart(country="US", postcode="94105", city="San Francisco"))
    check("an export waits for sales", export["needsConfirmation"] == ["export"],
          str(export["needsConfirmation"]))
    us = place({"requestId": f"acc-export-{RUN}",
                **cart(country="US", postcode="94105", city="San Francisco"),
                "customer": customer(address={"line1": "1 Market St", "postcode": "94105",
                                              "city": "San Francisco", "country": "US"})})
    where = f"{BASE}/orders/{us['reference']}"
    held = http("GET", f"{where}?token={us['accessToken']}")
    check("it is recorded, and nobody is asked to pay",
          held["status"] == "awaiting_confirmation" and not held["payment"]["canPayByCard"],
          held["status"])
    http("GET", f"{where}/proforma?token={us['accessToken']}&lang=en", expect=404)
    check("there is no proforma before sales confirms", True)
    http("GET", f"{BASE}/staff/orders/{us['reference']}?key={us['accessToken']}", expect=404)
    check("the buyer's own token does not open the sales page", True)
    time.sleep(3)
    check("the ERP has not heard of it", us["reference"] not in
          [o.get("reference") for o in http("GET", f"{ERP}/received")["orders"]])
    to_sales = [m for m in http("GET", f"{ERP}/mails")["mails"]
                if m["to"].startswith("sales@") and us["reference"] in m["subject"]]
    check("sales got one mail about it", len(to_sales) == 1)
    link = re.search(r"/api/shop(/staff/orders/\S+)", to_sales[0]["text"]).group(1)
    page = http("GET", BASE + link)
    check("the link shows the order and two buttons",
          "Acceptance d.o.o." in page and page.count('name="decision"') == 2)
    urllib.request.urlopen(BASE + link.partition("?")[0], timeout=30, data=urllib.parse.urlencode(
        {"key": link.partition("key=")[2], "decision": "confirm"}).encode()).read()
    held = http("GET", f"{where}?token={us['accessToken']}")
    check("confirmed by sales, it can be paid",
          held["status"] == "awaiting_payment" and bool(held["confirmedAt"]), str(held["confirmedAt"]))
    http("GET", f"{where}/proforma?token={us['accessToken']}&lang=en")
    check("and now there is a proforma", True)
    builder = http("POST", f"{BASE}/quote", cart(country="DE", postcode="10115", city="Berlin",
                                                 purpose="integration"))
    check("so does a German company that builds the motor in",
          builder["needsConfirmation"] == ["packaging"], str(builder["needsConfirmation"]))
    stale = place({"requestId": f"acc-stale-{RUN}", **cart(), "customer": customer()},
                  expect=409, agreedGrossCents=1)
    check("a total nobody agreed to is not ordered", "changed" in str(stale.get("error")))

    quote_only = http("POST", f"{BASE}/quote", cart(sku=QUOTE_ONLY_SKU), expect=400)
    check("a motor with no online price says so instead of inventing one",
          "not sold online" in str(quote_only.get("error")), str(quote_only.get("error")))

    print("\n=== 6. placing the order ===")
    req_id = f"acc-order-{RUN}"
    body = {"requestId": req_id, **cart(qty=2), "customer": customer()}
    created = place(body)
    ref, token = created["reference"], created["accessToken"]
    check("an order is created", bool(ref) and created["replay"] is False, ref)

    again = place(body)
    check("a double submit does NOT create a second order",
          again["reference"] == ref and again["replay"] is True)

    confirmed = [m for m in http("GET", f"{ERP}/mails")["mails"]
                 if ref in m["subject"] and "We confirm your order" in m["text"]]
    check("one confirmation is mailed, with the terms in it",
          len(confirmed) == 1 and "CISG" in confirmed[0]["text"]
          and f"version {http('GET', f'{BASE}/health')['termsVersion']}" in confirmed[0]["text"])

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

    print("\n=== 10. asking to cancel ===")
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
    check("the request is recorded", wd["replay"] is False, wd["submittedAt"])
    check("no statutory 14 days are promised to a company", wd["statutory"] is False)
    check("the notice names the goods and the order",
          SKU in wd["statement"] and ref in wd["statement"])

    twice = http("POST", f"{BASE}/withdrawals",
                 {"reference": ref, "token": token, "name": "Acceptance Buyer",
                  "email": "acceptance@example.com", "confirm": True}, expect=201)
    check("clicking again does not move the timestamp",
          twice["submittedAt"] == wd["submittedAt"] and twice["replay"] is True)

    after = http("GET", f"{BASE}/orders/{ref}?token={token}")
    check("the order stands until we have answered", after["status"] == "awaiting_payment",
          after["status"])
    check("and carries the notice back to the customer",
          (after["withdrawal"] or {}).get("statement") == wd["statement"])

    for _ in range(15):
        received = http("GET", f"{ERP}/received")
        if any(o.get("reference") == ref and "statement" in o for o in received["orders"]):
            break
        time.sleep(1)
    wd_events = [o for o in received["orders"] if o.get("reference") == ref
                 and "statement" in o]
    check("the ERP was told about the request", len(wd_events) == 1)
    if wd_events:
        check("without the customer's access token", "token" not in wd_events[0],
              ", ".join(sorted(wd_events[0])))

    print("\n=== 10b. the other 40-series motor can actually be bought ===")
    second = place({"requestId": f"acc-40-20-{RUN}", **cart(sku=SECOND_SKU),
                    "customer": customer()})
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
    zh = place(zh_body)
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

    return summary()


def summary():
    print("\n" + "=" * 70)
    print(f"  {len(PASS)} passed, {len(FAIL)} failed")
    if FAIL:
        for name in FAIL:
            print(f"    FAILED: {name}")
    print("=" * 70 + "\n")
    return 1 if FAIL else 0


def transfer():
    """The same purchase when proforma and invoice come from the ERP:

        ERP_DOCUMENTS=1 python dev_stack.py
        python acceptance.py
    """
    def mails(ref):
        return [m for m in http("GET", f"{ERP}/mails")["mails"]
                if ref in m["subject"] and not m["to"].startswith("sales@")]

    def until(what, seconds=25):
        for _ in range(seconds * 2):
            if value := what():
                return value
            time.sleep(0.5)
        return None

    print("\n=== paying by bank transfer, papers from the ERP ===")
    made = place({"requestId": f"acc-transfer-{RUN}", **cart(), "customer": customer()})
    ref, token = made["reference"], made["accessToken"]
    where = f"{BASE}/orders/{ref}"
    view = lambda: http("GET", f"{where}?token={token}")  # noqa: E731
    first = until(lambda: mails(ref)) or [{"text": "", "files": []}]
    check("the buyer first hears that we have the order, and not to pay yet",
          "do not pay yet" in first[0]["text"] and not first[0]["files"])
    http("GET", f"{where}/proforma?token={token}", expect=404)
    check("nothing is confirmed and there is no proforma", view()["confirmedAt"] is None)
    check("the ERP has the order", bool(until(lambda: ref in [
        o.get("reference") for o in http("GET", f"{ERP}/received")["orders"]])))

    http("GET", f"{ERP}/press/proforma/{ref}")
    check("the proforma confirms the order", bool(until(lambda: view()["confirmedAt"])))
    second = mails(ref)[1:]
    check("one mail brings confirmation, terms and the PDF",
          len(second) == 1 and second[0]["files"] == ["PI-TEST-1.pdf"]
          and "We confirm your order" in second[0]["text"] and "CISG" in second[0]["text"])
    check("the order page opens the ERP's own PDF",
          "%PDF" in http("GET", f"{where}/proforma?token={token}"))
    http("GET", f"{where}/proforma?token=wrong", expect=404)
    http("GET", f"{where}/documents/pi-{ref}?token=wrong", expect=404)
    http("GET", f"{where}/documents/inv-{ref}?token={token}", expect=404)
    check("nobody else opens it, and nothing not yet issued", True)

    http("GET", f"{ERP}/press/pay/{ref}")
    check("booked in the ERP, the transfer pays the order",
          bool(until(lambda: view()["status"] == "paid")))
    http("GET", f"{ERP}/press/invoice/{ref}")
    check("the invoice is mailed and on the order page",
          bool(until(lambda: "INV-TEST-1" in [d["number"] for d in view()["documents"]])))
    time.sleep(6)
    check("four mails in all, each once",
          [m["files"] for m in mails(ref)] == [[], ["PI-TEST-1.pdf"], [], ["INV-TEST-1.pdf"]],
          str([m["subject"] for m in mails(ref)]))
    return summary()


if __name__ == "__main__":
    sys.exit(transfer() if http("GET", f"{BASE}/health").get("erpDocuments") else main())
