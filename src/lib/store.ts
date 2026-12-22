// ─────────────────────────────────────────────────────────────────────────────
// Online store (Stripe) — OFF by default.
//
// The whole shop scaffold is dormant until STORE_ENABLED is true. While it's
// false the site behaves exactly as before: every product shows "Request a
// Quote" and no "Buy now" buttons appear anywhere.
//
// HOW TO GO LIVE (when a product is actually in stock):
//   1. In Stripe → Payment links (https://dashboard.stripe.com/payment-links)
//      create a link for the product. Turn on "Collect shipping address" and,
//      for EU VAT, enable Stripe Tax. Set the "after payment" redirect to
//      https://emotres.com/order-confirmed/
//   2. Paste that link into the product's `stripePaymentLink` in
//      src/lib/products.ts and set `inStock: true`.
//   3. Flip STORE_ENABLED to true below.
//   4. Deploy.
//
// Only products that are in stock AND have a payment link get a Buy button —
// everything else stays quote-only, so custom / made-to-order motors are never
// accidentally "buyable".
// ─────────────────────────────────────────────────────────────────────────────

import type { Locale } from '../i18n/locales';
import type { Product } from './products';

export const STORE_ENABLED = false;

/** True when this product can be purchased online right now. */
export function isBuyable(product: Product): boolean {
  return STORE_ENABLED && product.inStock === true && !!product.stripePaymentLink;
}

// ─────────────────────────────────────────────────────────────────────────────
// The service-backed shop (shop-service/), which replaces the Stripe Payment
// Link scaffold above. Prices, VAT and carriage are decided by the service;
// this flag only decides whether the site SHOWS the cart at all.
//
// Off unless NEXT_PUBLIC_SHOP_ONLINE is "true" at build time. The default is
// off on purpose: switching the shop on in front of customers is the owner's
// decision, not a side effect of a deploy. Development and staging builds set
// the variable; the production build does not until he says so.
// ─────────────────────────────────────────────────────────────────────────────

export const SHOP_ONLINE = process.env.NEXT_PUBLIC_SHOP_ONLINE === 'true';

/**
 * True when this product can be put in the cart.
 *
 * A product with no net price is quote-only by definition — shop-service
 * refuses a line for it — so the cart must not offer it either.
 */
export function isSellableOnline(product: Product, locale: Locale = 'en'): boolean {
  return shopOpenIn(locale) && product.priceNetEur !== undefined;
}

/**
 * The Chinese pages show the motors but do not sell them: buyers in China are
 * supplied from the factory, so they are sent to an enquiry instead.
 */
export function shopOpenIn(locale: Locale): boolean {
  return SHOP_ONLINE && locale !== 'zh';
}
