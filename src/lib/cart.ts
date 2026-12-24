// ─────────────────────────────────────────────────────────────────────────────
// The cart lives in the browser, and holds SKUs and quantities — never prices.
//
// A cart that remembered prices would be a cart that could be edited into a
// discount. What a thing costs is answered by shop-service at checkout, every
// time, from the catalogue it was deployed with.
// ─────────────────────────────────────────────────────────────────────────────

'use client';

import { useMemo, useSyncExternalStore } from 'react';
import type { Locale } from '@/i18n/locales';

const KEY = 'emotres.cart.v1';
const EVENT = 'emotres:cart';

/** Of one motor. More is refused by shop-service (MAX_QTY_PER_LINE there). */
export const MAX_QUANTITY = 50;

export interface CartItem {
  sku: string;
  quantity: number;
}

function parse(raw: string | null): CartItem[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data
      .filter((e): e is CartItem =>
        !!e && typeof e === 'object' &&
        typeof (e as CartItem).sku === 'string' &&
        Number.isFinite((e as CartItem).quantity),
      )
      .map(e => ({ sku: e.sku, quantity: Math.max(1, Math.min(MAX_QUANTITY, Math.trunc(e.quantity))) }))
      .filter(e => e.sku.length > 0 && e.sku.length < 64);
  } catch {
    return [];
  }
}

// Set only when the browser stores nothing for us (site data blocked, or full).
// The cart then lasts until the page is reloaded. The header reads the cart on
// every page, so an error here would take the whole site down.
let unsaved: string | null = null;

function readRaw(): string {
  if (unsaved !== null) return unsaved;
  try {
    return window.localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

export function readCart(): CartItem[] {
  if (typeof window === 'undefined') return [];
  return parse(readRaw());
}

function writeCart(items: CartItem[]): void {
  if (typeof window === 'undefined') return;
  const raw = JSON.stringify(items);
  unsaved = null;
  try {
    window.localStorage.setItem(KEY, raw);
  } catch {
    unsaved = raw;
  }
  // Same-tab listeners: the storage event only fires in OTHER tabs.
  window.dispatchEvent(new CustomEvent(EVENT));
}

export function cartCount(items: CartItem[]): number {
  return items.reduce((n, i) => n + i.quantity, 0);
}

const CART = { en: 'Cart', sl: 'Košarica', zh: '购物车' } as const;

/** The cart link as a screen reader says it, which sees neither icon nor badge. */
export function cartLabel(locale: Locale, count: number): string {
  if (count === 0) return CART[locale];
  return locale === 'zh' ? `${CART.zh}（${count}）` : `${CART[locale]} (${count})`;
}

/** False while a line has no price: the shop would refuse the whole order for it. */
export function readyForCheckout(rows: { net: number | null }[]): boolean {
  return rows.every(row => row.net !== null);
}

/** What was typed into a quantity field, or null while it is not a number yet. */
export function typedQuantity(text: string, max: number): number | null {
  const typed = Math.trunc(Number(text));
  return typed >= 1 ? Math.min(max, typed) : null;
}

export function addToCart(sku: string, quantity = 1): void {
  const next = readCart();
  const found = next.find(i => i.sku === sku);
  if (found) found.quantity = Math.min(MAX_QUANTITY, found.quantity + quantity);
  else next.push({ sku, quantity: Math.max(1, Math.min(MAX_QUANTITY, quantity)) });
  writeCart(next);
}

export function setCartQuantity(sku: string, quantity: number): void {
  const next = readCart()
    .map(i => (i.sku === sku ? { ...i, quantity: Math.max(0, Math.min(MAX_QUANTITY, Math.trunc(quantity))) } : i))
    .filter(i => i.quantity > 0);
  writeCart(next);
}

export function removeFromCart(sku: string): void {
  writeCart(readCart().filter(i => i.sku !== sku));
}

export function clearCart(): void {
  writeCart([]);
}

function subscribe(listener: () => void): () => void {
  window.addEventListener(EVENT, listener);
  window.addEventListener('storage', listener); // changed in another tab
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}

/**
 * Cart state, shared by every component that mounts this hook: writes go
 * through the store and come back as an event, so the navbar badge and the
 * cart page can never show different contents.
 *
 * `ready` is false in the static HTML, where nobody's cart is known. An unread
 * cart and an empty one look the same and mean opposite things.
 */
export function useCart() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  const items = useMemo(() => parse(raw), [raw]);
  return {
    items,
    ready: raw !== null,
    count: cartCount(items),
    add: addToCart,
    setQuantity: setCartQuantity,
    remove: removeFromCart,
    clear: clearCart,
  };
}
