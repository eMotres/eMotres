# shop-service

The server side of the emotres.com shop. emotres.com is a static Next.js
export with no server of its own, so every decision that must not be taken in
the browser is taken here: what a thing costs, what VAT applies, and what the
order says. A page may *display* a price; it never computes the one charged.

Python standard library only, no dependencies. One file, `shop_service.py`,
plus one SQLite database.

Implements steps 2, 3 and 6 of
`../reports/shop-implementation-plan-2026-12-21.md` (shop spec v1, §2–§6).

## Endpoints

All under `/api/shop/` — **not** `/shop/`, which the static site already uses
for the catalogue pages.

| Method | Path | What it does |
| --- | --- | --- |
| `GET`  | `/api/shop/health` | liveness, and whether sign-in is available |
| `GET`  | `/api/shop/me` | who the bearer token belongs to, if anyone |
| `GET`  | `/api/shop/catalogue` | what the shop knows how to sell |
| `POST` | `/api/shop/quote` | prices a cart. Creates nothing — no order, no reservation, no payment |
| `POST` | `/api/shop/orders` | creates the order, before any payment starts |
| `POST` | `/api/shop/orders/<ref>/pay` | opens (or reopens) the card payment page and returns its address |
| `GET`  | `/api/shop/orders/<ref>?token=…` | the customer's own view of one order |

A wrong token and a missing order both answer `404`, so the endpoint cannot be
used to find out which references exist.

## The two rules worth knowing

**Money is integer cents, everywhere.** VAT is taken on the line total, not per
unit, so the order always matches the invoice.

**VAT rates are never guessed.** `OSS_ACTIVE` is off and
`OSS_DESTINATION_RATES` is empty until the Union OSS registration is real.
While off, EU consumers are charged the Slovenian 22 % under the €10,000
threshold. Switched on without a rate for a country, that country's orders stop
for manual review rather than being charged an invented rate. Fill the rates
from the European Commission's published list on the day OSS starts.

The same rules live in `../src/lib/pricing.ts` for display, and the two test
suites use the same cases on purpose: if one drifts, a test fails instead of a
customer being charged the wrong amount.

## Companies only, and orders that wait for sales

The owner's decision of 2026-12-22. The rules live in `build_quote` and
`create_order`; the browser only shows the answer.

- **Who may buy.** `customerType` has to be `business`; consumers are refused
  while `SELL_TO_CONSUMERS` is off. Inside the EU the proof is a VAT number that
  VIES calls valid in the delivery country. Outside it there is no such register,
  so the order carries the company's registration number and a person checks it.
- **What for.** `purpose` is `integration`, `resale` or `own-use`. A buyer in
  another EU country who builds the motor in or uses it is an end user, and then
  MOTRES is the packaging producer there (Regulation (EU) 2025/40,
  art. 3(1)(15)). A reseller carries that duty itself.
- **Which orders wait.** Every delivery outside the EU, and every end user in an
  EU country that is not in `PACKAGING_COUNTRIES`. Such an order is stored as
  `awaiting_confirmation`: the motors are reserved, the ERP hears nothing, there
  is no proforma and nothing to pay. Sales gets a mail with a link to
  `/api/shop/staff/orders/<ref>?key=...`; opening it decides nothing, its two
  buttons do. Confirmed, the order goes to the ERP and the buyer gets the
  proforma. Declined, it is cancelled and the motors are free again. Whoever has
  the link can decide, so it goes to `SHOP_STAFF_MAIL` alone.
- **For how long.** Five working days (Terms, section 5). After that the order
  lapses by itself, the motors are free and the buyer is told.
- **The confirmation is the contract.** `confirmed_at` is the moment our
  confirmation was mailed. Before it no company's order can be paid, there is no
  proforma, the buyer can take the order back, and the five working days run.
  With mail off, the service keeps orders closed.
- **Terms.** The buyer accepts a version by name (`termsVersion`). The text comes
  from `src/content/terms` through `terms.json`, every version sold under stays
  in the database, and the order confirmation carries the accepted text. The
  service refuses to start when a text changed without a new version number.
- **Where to.** Only the countries in `countries.json`, the checkout's own list.
- **When.** `ORDERS_OPEN` is a second lock next to the stock: the first motors
  booked into the ERP must not open the shop by themselves.

Every order carries `agreedGrossCents`, the total on the screen; if it is no
longer the total, the answer is `409` with the new quote.

## Catalogue

Generated from the site's own product list, never scraped from the pages:

```bash
node --experimental-strip-types scripts/export-catalogue.ts   # from the repo root
```

Regenerate and copy `catalogue.json` to the server after any catalogue change.
A product with no net price is exported too, with `priceNetEur: null`, so the
service can answer "quote only" instead of "unknown SKU".

## VAT numbers are checked, not believed

A reverse charge means giving up 22 % of the invoice because the buyer says it
is a VAT-registered business elsewhere in the EU. `vies.py` checks that claim
against the European Commission's VIES REST API before any exemption is given.

Anything the browser sends about validation is ignored: a `vatIdValidated`
field in the request body does nothing. It used to be trusted, which meant a
buyer could choose their own tax rate by editing one field.

Three outcomes, never two — `valid`, `invalid`, `unverified` — and only
`valid` exempts. For a company, an unreachable VIES stops the order until it
answers again: the number is also the proof that the buyer is a company.

A valid number from a member state other than the delivery country does **not**
exempt automatically either: that is a triangulation case, and it goes to a
person. Decided answers are cached for `VIES_CACHE_TTL` (a day by default);
`unverified` is never cached.

## Shipping

`eurosender.py` quotes carriage against Eurosender's public API, built from
the official OpenAPI description (2025-03.1, read 2026-12-21):
`POST /v1/quotes` with an `x-api-key` header.

Carriage follows the goods — it is an ancillary cost of the same supply — so
it takes the rate the goods take, 0 % on a reverse charge included.

Three deliberate refusals:

- **A product whose packed parcel has not been measured cannot be quoted.**
  Inventing a box size would produce a price we could not honour.
- **Millimetres round UP to whole centimetres.** A parcel declared smaller
  than it is buys a rate the courier will not accept.
- **No rate means the cart is not payable.** There is no fallback price, and
  an empty or non-euro answer is an error, not free shipping. A total that
  excludes carriage is not a total.

The default host is the **sandbox**. A wrong environment must cost a wrong
quote, never a real booking. This module never books a shipment.

### Needed before shipping can be quoted for real

One thing: a Eurosender API key (`EUROSENDER_API_KEY`). The API itself is free.

The parcels are in place. Gross weight is the bare motor plus 20 g of
packaging — the owner's rule of 2026-12-21 — taken from each product's own
spec table, so 0.145 kg for the 40_12 and 0.20 kg for the 40_20. Both come in
the same 81 x 51 x 51 mm retail box (packaging spec v8). One to four boxes, of
either model, travel in one padded bubble mailer (owner, 2026-12-22):
`packaging.perMailer`. A fifth motor opens a second mailer. The mailer itself is
an allowance, 10 mm per side and 30 g, not a measurement.

`src/lib/products.test.ts` fails if a packed weight stops matching its bare weight, which is the drift that would
otherwise quote a rate for a parcel that is not the parcel.

A product that is priced for online sale but has no parcel fails that test
too: without it, the refusal arrives at checkout, in front of the customer.

Weights go to the carrier as they are: Eurosender's own schema types `weight`
as a number. Its smallest parcel is 15 x 11 x 1 cm and 1 kg, so anything below
that, which is every mailer of 40-series motors, is declared at the minimum. If
a carrier turns
out to refuse a fractional weight, `EUROSENDER_ROUND_WEIGHT_UP=1` rounds
parcels up to whole kilograms — up, never down, for the same reason the
dimensions round up.

## Single sign-on

The owner's rule of 2026-12-21: someone already signed in to aerostator.com
should be able to buy on emotres.com without a second account. AeroStator is
already an OAuth 2.1 authorization server — PKCE S256, dynamic client
registration, discovery at
`https://aerostator.com/.well-known/oauth-authorization-server` — so the shop
becomes a client of it rather than a second account system.

The shop side is built: pass `Authorization: Bearer <token>` to
`/api/shop/orders` and the buyer is taken from the account instead of from the
request body. Two deliberate choices:

- A token that is present but cannot be verified **fails the order** with 401.
  It is never downgraded to a guest purchase, because that would attach the
  order to whatever address the body happened to carry.
- An AeroStator that cannot be reached is an error too, not "signed out".

**The shop has no sign-in of its own yet, so `AEROSTATOR_USERINFO_URL` stays
empty.** AeroStator has the endpoint (`/oauth/userinfo`), but it answers for the
token of every connected service. An order would then also accept a token that a
buyer gave to the chat or to another application. The shop needs to be a client
of its own first:

- registered at AeroStator, with the return address on this site;
- start and return routes here with state, PKCE and nonce, and an ID token whose
  audience is the shop;
- a session cookie of the shop instead of a token in the request.

Until then `signInAvailable` is false and checkout uses the guest flow. A buyer
opens the order by the link in the mail.

## Documents

**This service never issues an invoice.** It issues a *proforma* (predračun):
a request for payment, not a tax document. The invoice is the accounting
system's job — one numbering sequence, one place that reports VAT, one place
that knows about fiscal verification. A shop printing its own invoice numbers
would be a second sequence nobody reconciles, and the first VAT return would
find it. The order reaches the ERP through the outbox; the invoice comes back
from there.

`documents.py` renders two things, in English, Slovenian and Chinese:

- the **proforma**, at `GET /api/shop/orders/<ref>/proforma?token=…&lang=en|sl|zh`
  — the customer's own document, behind the customer's own token, `no-store`
  and `noindex`;
- the **order confirmation** mail.

Both print the product's name in the document's language and the country's
name rather than its code (`countries.json`, generated from the same list the
checkout offers, so a country cannot be selectable on the form and unknown on
the paperwork).

Two details that are easy to get wrong and expensive to get wrong:

- **Bank details are never hard-coded.** With `BANK_IBAN` unset the proforma
  says the payment details will follow, instead of printing a number somebody
  guessed. A proforma with the wrong IBAN sends a customer's money to a
  stranger.
- **The exemption clause is the one for goods.** Intra-EU business sales cite
  Article 138(1) of Directive 2006/112/EC (1. točka 46. člena ZDDV-1), exports
  cite Article 146 (52. člen). Article 196 — the reverse charge for *services*
  — is the one that gets written by mistake, and a test fails if it reappears.

Output is HTML, not PDF: a PDF carrying both Slovenian and Chinese needs
embedded fonts and a library, and this service has no dependencies by design.
The page prints to PDF from any browser, and the document an accountant files
is the ERP's invoice.

## Paying by bank transfer

Bank transfer needs no provider: the buyer pays the proforma. What `ERP_DOCUMENTS`
decides is whose proforma it is (contract agreed with the ERP on 2026-12-23).

**Off (default):** the shop prints its own proforma and sends it with the
confirmation. It never hears that a transfer arrived, and sends no invoice.

**On:** the ERP's proforma is the only one.

1. The order reaches the ERP. The buyer gets "we have received your order, do not pay yet".
2. A person issues the proforma on the ERP's Shop orders screen. The shop asks
   `GET /order-documents?reference=…` every `SHIPMENT_INTERVAL` seconds.
3. The first proforma sends one mail: our confirmation, the accepted terms and the
   PDF (`GET /documents/<id>/pdf`). The contract is made by that mail (Terms,
   section 5), so nobody can pay before it, by card either. No proforma within five
   working days: the order lapses as before.
4. A person books the transfer in the ERP. `paidAt` makes the order `paid`, closes an
   open card page and mails a receipt. A payment taken back there makes it unpaid again.
5. Every invoice and credit note is mailed once, and is on the order page.

A proforma for another total or currency than the order's is not used and is logged as
an error. An ended order is never confirmed or paid, but still gets its credit note.

Switch it on only when the ERP answers both routes and no order is open.

## Checking the whole path before switching it on

`acceptance.py` walks a purchase from end to end against a running
`dev_stack.py` and prints every step with the figure it expects:

```
python dev_stack.py        # one terminal
python acceptance.py       # another
```

The unit tests prove each piece with the rest faked out; this proves the
pieces are wired to each other — a real request to the real service, which
calls the carrier, the VAT check and the ERP, and writes a real database.
50 checks, covering the catalogue, VAT at home and across the border, a VAT
id that does not exist, what the shop refuses to sell, the order and its
replay, the documents in both languages, the ERP hand-off and the whole
withdrawal. Run it before turning the shop on, and after touching anything
in it.

The stand-ins are all local, VIES included: an acceptance run must not send
somebody else's VAT number to the Commission every time it executes.

## Withdrawal from the contract

A consumer who buys here can withdraw within 14 days, and Slovenian law is
unusually prescriptive about how that must work. The implementation follows
ZVPot-1 (consolidated, as amended by ZVPot-1A, Ur. l. RS 1799/26) article by
article, because each of these has a penalty or a cost attached:

| Article | What it requires | Where it lives |
| --- | --- | --- |
| 134 | 14 days, no reason needed | `/withdraw/` and this service |
| 135(2) | the "made to order" exception covers only goods made to the consumer's own precise instructions AND adapted to their personal needs | a catalogue motor is neither, so the right applies to everything sold here |
| 136 | the clock starts when the goods are physically received | stated on the page, not computed here |
| 137 | if we never told them, the period becomes a YEAR | the pre-contract notice in the checkout |
| 138 | the form is optional — any unambiguous statement withdraws | the page says so, and offers the model form |
| 138.a(1) | a withdrawal FUNCTION: plainly labelled, permanently available, visible | the footer link on every page, plus the order page |
| 138.a(3) | a second, explicit confirming step | `confirm: true`; the service refuses without it |
| 138.a(4) | a receipt on a durable medium repeating the content and the date and time | `documents.withdrawal_receipt`, mailed through the outbox |
| 140, 141, 143 | return within 14 days, consumer pays return carriage, refund within 14 days by the original means | the wording on the page and in the receipt |

`POST /api/shop/withdrawals` takes `{reference, token?, name, email, note?,
confirm}`. The caller proves it is the buyer either with the access token from
their own order link or with the e-mail the order was placed with — the law
wants this function easy to reach, but a reference on its own would let a
passer-by cancel somebody else's motor.

* **The same declaration sent again within an hour** returns the first one,
  timestamp unchanged: that timestamp is the consumer's proof they were in time.
* **Any other one** (other words, later, or now with the order link) is recorded
  with its own text and date, answered with a receipt and sent to the ERP. The
  shop does not know whether our staff declined the earlier one, so the ERP
  decides: a new case, a confirmation of the open one, or a repeat.
* **With the order link** a consumer's declaration ends the order here, whatever
  came before it. **Without it** the order goes on, and can still be paid, until
  our staff have decided in the ERP; the order page says that a notice came in
  and how to confirm or deny it. Otherwise anybody who knows the reference and
  the address could stop a purchase. The ERP marks a payment that arrives while
  such a case is open, and issues no proforma. After five without the link the form points to the link
  and to sales@emotres.com; after ten with the link, to sales@emotres.com.

While an order waits for our own confirmation the ERP does not have it, so a
notice without the link goes to sales by mail and onto the staff page. The page
does not confirm an order while there is a notice it has not shown. A company's
order that is not confirmed yet is taken back at once by the link (Terms,
section 5); without it our staff ask the buyer first.

Business orders have no statutory right (ZVPot protects consumers). The
request is still recorded, and the receipt says plainly what it is instead of
promising a refund nobody owes.

Two things the service deliberately does NOT do: it does not ask why, and it
does not offer anything instead. Dark patterns around this function are
exactly what the market inspectorate looks for.

## Mail

Off by default. `mailer.py` follows the forms-service pattern (SMTP login, or
an IP-allowlisted relay with no secret), and sends nothing at all until
`SHOP_MAIL_ENABLED=1` — a shop that mails customers the moment it is deployed
is a shop that mails customers before anyone has read what it says.

The confirmation goes through the outbox like the ERP hand-off, so a slow mail
server cannot fail an order that is already recorded. With mail off, the
confirmation event is logged loudly and closed rather than queued: a year of
confirmations firing the day somebody sets `SMTP_USER` would be worse than not
sending them.

## ERP hand-off

Orders are pushed to the ERP through an **outbox** table: the order is written
first and the ERP event queued in the same transaction, so an ERP outage delays
the hand-off instead of losing it. Failed pushes back off exponentially (10 s
doubling to an hour) for up to `OUTBOX_MAX_ATTEMPTS` tries. The event key is
derived from the order and the event kind, so a retried request or a replayed
webhook never produces a second ERP order.

`requestId` does the same job one level up: the same key always returns the same
order, so a double-clicked checkout cannot create two.

## Trying the whole thing on one machine

```bash
python dev_stack.py        # from this directory
npm run dev                # from the repository root, in another terminal
```

`dev_stack.py` starts three things: a stand-in Eurosender that answers with a
fixed rate, a stand-in ERP that records what we push at it, and the service
itself on a temporary database pointed at both. Everything between the browser
and those two edges is the real thing — real VAT rules, real VIES, real
database, real outbox, real order references.

The stand-ins exist because the real Eurosender needs a key we do not have and
the real ERP must not receive test orders. The test parcel dimensions in that
script are stand-ins too: both motors have `packaging: null` in the real
catalogue, and the service refuses to quote carriage for an unmeasured parcel
on purpose. Do not copy those numbers anywhere.

`.env.development` points the site at `127.0.0.1:8099` and switches the cart
on. `next build` does not read that file, so a production build keeps the shop
off until `NEXT_PUBLIC_SHOP_ONLINE=true` is set deliberately.

## Tests

```bash
python -m unittest discover -s shop-service -v
```

Standard library only. The tests use a temporary database and catalogue
and never touch the ERP.

## Install (on the EU box)

```bash
sudo mkdir -p /opt/motres/shop /srv/motres/shop
sudo cp shop_service.py documents.py eurosender.py mailer.py vies.py \
        catalogue.json countries.json /opt/motres/shop/
sudo chown -R www-data:www-data /srv/motres/shop

sudo cp shop.env.example /etc/motres/shop.env
sudo chmod 600 /etc/motres/shop.env
sudo $EDITOR /etc/motres/shop.env

sudo cp motres-shop.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now motres-shop

# then paste nginx-shop.conf.snippet into the emotres.com server block
sudo nginx -t && sudo systemctl reload nginx
```

Back up `/srv/motres/shop/shop.sqlite3`: it is the record of what people
ordered.

## Card payments

`revolut.py`, Revolut's hosted checkout. Inert until `REVOLUT_SECRET_KEY` is
set, and pointed at the sandbox unless `REVOLUT_BASE_URL` says otherwise.

1. The order exists first. `POST /orders/<ref>/pay` creates one Revolut order
   for exactly the recorded total; a second click returns the same page.
2. The customer pays on Revolut's page. No card data reaches this service.
3. The service asks Revolut (`PAYMENT_INTERVAL`, and when the customer looks at
   the order page). Only `completed` with the right amount, currency and
   reference makes the order `paid`. Coming back from the page proves nothing.
4. `order.paid` goes to the ERP (`POST /sales-order-payments`), once per
   payment, marked `environment: live | sandbox`, and one mail goes to the
   customer. A 409 or 422 from the ERP is not retried: it stays in the outbox
   with its error for a person.
5. Money that arrives in the wrong amount or currency does not pay the order.
   The ERP is told what arrived and the card button goes away.

An order can be paid by card for `PROFORMA_VALID_DAYS`. A withdrawn order has
its open payment page cancelled; if the money still arrives, the order stays
withdrawn, the ERP is told `afterWithdrawal: true`, and the log asks for a
refund. There is no webhook: polling needs no second secret and no open door.

**Checked against the real sandbox, 2026-12-22** (`dev_stack.py --revolut-sandbox`):
a paid order, a declined card (the Revolut order stays `pending`, the customer
can try another card) and a withdrawal while the page is open (`cancelled`, the
page says so). Revolut refuses `localhost` and IP addresses in `redirect_url`,
so that run uses `http://shop.localhost:3000`; `https://emotres.com` is accepted.
Revolut's own page shows a pre-ticked sign-up offer under the card form.

## Not built yet

Stripe as the second payment provider. Refunds are deliberately manual: a
person makes them in Revolut Business and records them in the ERP.
