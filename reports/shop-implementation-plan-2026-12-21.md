# eMotres shop — implementation plan

Working document, 2026-12-21. Follows "eMotres — ТЗ на разработку интернет-магазина v1"
(14 Dec 2026). Pilot catalogue: **CIANO14 40_12** and **CIANO14 40_20**.

## 0. Reconnaissance — done 2026-12-21

What the spec told us to establish before any code:

**Repository and site.** `C:\Users\vadim\Projects\eMotres`, Next.js 16, `output: "export"`
(fully static), Tailwind 4, zod. Served by nginx on the EU server since the 17 Dec migration.
Firebase hosting is no longer the target.

**Existing cart: none.** There is a dormant scaffold in `src/lib/store.ts`: a global
`STORE_ENABLED = false` plus `isBuyable()`, and `src/components/BuyButton.tsx` which links
straight to a per-product **Stripe Payment Link**. No cart, no server-side pricing, no stock
check, no order record. It satisfies "one product, one link", not the spec.

**Backend precedent.** `forms-service/` is a single-file Python service (`forms_service.py`)
behind a systemd unit and an nginx snippet. The shop backend should follow the same shape
rather than invent a new deployment pattern.

**ERP.** `C:\Users\vadim\Projects\motres_erp`, FastAPI. The endpoints the shop needs already
exist — no ERP feature work is expected, only an agreed service account and API contract:
- customers: `GET/POST/PATCH /customers`
- sales orders: `POST /sales-orders`, `GET /sales-orders[/{id}]`, `PATCH`, lines,
  `POST /sales-orders/{id}/confirm`, `/cancel`, `/require-proforma`, `/goods-location`
- stock: `GET /inventory/on-hand`, `/lots`, `/serials`, `/stock-moves`
- items: `GET /items[/{id}]`
- shipments: `GET /sales-orders/{id}/shipments`, `PATCH /shipments/{id}`
- also present: `invoices`, `returns`, `deliveries`, `carrier`, `shipping`, `minimax`
This repo must not modify the ERP (AGENTS.md). ERP-side changes, if any turn out to be
needed, go to the ERP session.

**Catalogue.** `src/lib/products.ts` (EN) and `products.zh.ts` (ZH mirror). `ciano-40-12`
exists, `inStock: false`. **40_20 does not exist** and has to be created.

## 1. Decisions that override or extend the spec

**Payment provider.** The spec names Stripe Checkout. On 2026-12-21 the owner chose
**Revolut Merchant as the primary acquirer** (1 % + €0.20 EEA consumer cards, settlement in
24 h) with **Stripe as the second channel** (1.5 % + €0.25, but it is the only one of the two
with Alipay and WeChat Pay, which our Chinese customers use). The Revolut merchant
application is under review, outcome expected 22 Dec. Therefore the checkout layer is written
**provider-agnostic**: one `PaymentProvider` interface, Revolut first, Stripe second.
Everything the spec says about payment handling — server-side confirmation only, browser
return proves nothing, idempotent event handling, no double capture — applies to both.

**The existing Payment Link scaffold is a dead end** for this spec: it cannot do server-side
pricing, stock reservation, VAT by destination or an order record. It stays untouched and
disabled until the new flow replaces it.

## 2. Ordered steps

Each step is small enough to review on its own. Nothing touches the live site: work lands on
a branch and is verified locally, then on a test host, per spec §1.

1. **Catalogue foundation.** Add `ciano-40-20` with real data from the AeroStator saved
   results. Extend the `Product` type with what the shop needs and the marketing pages do not
   have: net price as a number, VAT treatment, ERP SKU, and packed weight plus the three box
   dimensions that Eurosender quoting needs (spec §5).
2. **Price and VAT engine** (spec §2, §4). Server-side: net price, Slovenian 22 % for domestic,
   destination rates for EU B2C under the chosen regime, VIES check for EU B2B, export
   exemption only with proof. Dual display: gross for Slovenia, net clearly labelled for
   business.
3. **Shop backend skeleton.** New `shop-service` following the forms-service pattern:
   catalogue/price endpoint, cart quote, ERP client, order creation, event queue with retry
   and idempotency (spec §6).
4. **Eurosender quoting** (spec §5) — rates before payment from Ljubljana to destination,
   using the per-SKU packaging from step 1. Our business account and monthly invoicing are
   already set up.
5. **Checkout and payment** (spec §3) — provider-agnostic, Revolut first; order and reservation
   created before payment starts; status changes only on verified server-side confirmation.
6. **Order documents and ERP hand-off** (spec §3, §6) — confirmation mail, proforma for
   wholesale, full payment / provider fee / bank payout recorded separately.
7. **Customer account** (spec §7) — profile, address book, order history, reorder.
8. **Returns and right of withdrawal** (spec §8) — the standalone on-site withdrawal form
   required by ZVPot-1A art. 138.a, available without an account.
9. **Acceptance** (spec §9) — the full test list, then the pre-launch sign-off items.

## 3. Open questions for the owner

1. **Stock.** The spec allows a Buy button only against confirmed stock ready to ship. Memory
   says production starts on payment and only CIANO14 40 is in production. If neither 40_12
   nor 40_20 is physically on the shelf, both stay "Request a quote" and the shop has nothing
   buyable at launch.
2. **Prices.** 40_12 is listed at €150 as an engineering sample, series price €60 "coming
   soon". 40_20 has no price. The spec requires confirming per SKU whether the listed price
   includes VAT.
3. **Data inconsistency on the live 40_12 page.** `power: '4 kW'` contradicts both the saved
   simulation (0.88 kW rated, 1.17 kW peak) and the page's own key claim of 8 kW/kg at
   0.125 kg, which is about 1 kW. Not changed without the owner's word.


## Decision 2026-12-21 — sign-in is AeroStator's, not the shop's

Owner: «авторизацию лучше пользователю делать сквозную с АэроСтатором. Если
авторизировался, то уже спокойно может покупать на eMotres.»

This replaces step 7 of the plan above. The shop does not get its own account
system. AeroStator already runs a full OAuth 2.1 authorization server
(PKCE S256, dynamic client registration, RFC 8414 discovery), so emotres.com
becomes a client of it.

Checked, not assumed: `https://aerostator.com/.well-known/oauth-authorization-server`
on 2026-12-21 advertises authorize/token/register/revoke, `code` + PKCE S256,
and eight scopes — all of them about catalog, machines, designs, projects and
productions. There is **no `openid` scope and no userinfo endpoint**, so today
nothing can answer "which person does this token belong to?".

Therefore the work splits in two:

- **Here (done).** `shop_service.py` accepts `Authorization: Bearer <token>`,
  resolves it through `AEROSTATOR_USERINFO_URL`, and takes the buyer from the
  account rather than the request body. An unverifiable token is a 401, never
  a guest order; an unreachable AeroStator is an error, never "signed out".
  Identities are cached for five minutes so a checkout does not hammer it.
  Nine tests cover the forged token, the unreachable server, the answer with
  no subject, and the cache.
- **In the AeroStator repository (not ours).** Add an identity scope
  (e.g. `profile:read`) and an endpoint returning `{sub, email, name}` for a
  bearer token. Until it exists, `AEROSTATOR_USERINFO_URL` stays empty,
  sign-in reports itself unavailable, and checkout uses the guest flow.

The browser side is an ordinary authorization-code + PKCE flow against the
endpoints above; since the site is a static export, the shop registers as a
public client and keeps no secret.
