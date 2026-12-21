// ─────────────────────────────────────────────────────────────────────────────
// The cart lives in the browser, and holds SKUs and quantities — never prices.
//
// A cart that remembered prices would be a cart that could be edited into a
// discount. What a thing costs is answered by shop-service at checkout, every
// time, from the catalogue it was deployed with.
// ─────────────────────────────────────────────────────────────────────────────

'use client';

import { useCallback, useEffect, useState } from 'react';

const KEY = 'emotres.cart.v1';
const EVENT = 'emotres:cart';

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
      .map(e => ({ sku: e.sku, quantity: Math.max(1, Math.min(99, Math.trunc(e.quantity))) }))
      .filter(e => e.sku.length > 0 && e.sku.length < 64);
  } catch {
    return [];
  }
}

export function readCart(): CartItem[] {
  if (typeof window === 'undefined') return [];
  return parse(window.localStorage.getItem(KEY));
}

function writeCart(items: CartItem[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEY, JSON.stringify(items));
  // Same-tab listeners: the storage event only fires in OTHER tabs.
  window.dispatchEvent(new CustomEvent(EVENT));
}

export function cartCount(items: CartItem[]): number {
  return items.reduce((n, i) => n + i.quantity, 0);
}

/**
 * Cart state, shared by every component that mounts this hook: writes go
 * through localStorage and come back as an event, so the navbar badge and the
 * cart page can never show different contents.
 */
export function useCart() {
  const [items, setItems] = useState<CartItem[]>([]);
  // Nothing is read during render: a static export is prerendered on a machine
  // with no localStorage, and reading it in the initial state would make the
  // server and client markup disagree.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => setItems(readCart());
    sync();
    setReady(true);
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const add = useCallback((sku: string, quantity = 1) => {
    const next = readCart();
    const found = next.find(i => i.sku === sku);
    if (found) found.quantity = Math.min(99, found.quantity + quantity);
    else next.push({ sku, quantity: Math.max(1, Math.min(99, quantity)) });
    writeCart(next);
  }, []);

  const setQuantity = useCallback((sku: string, quantity: number) => {
    const next = readCart()
      .map(i => (i.sku === sku ? { ...i, quantity: Math.max(0, Math.min(99, Math.trunc(quantity))) } : i))
      .filter(i => i.quantity > 0);
    writeCart(next);
  }, []);

  const remove = useCallback((sku: string) => {
    writeCart(readCart().filter(i => i.sku !== sku));
  }, []);

  const clear = useCallback(() => writeCart([]), []);

  return { items, ready, count: cartCount(items), add, setQuantity, remove, clear };
}
