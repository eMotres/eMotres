import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MAX_QUANTITY, addToCart, clearCart, readCart, readyForCheckout, removeFromCart, setCartQuantity, typedQuantity,
} from './cart.ts';
import { readPlacedOrders, rememberOrder, tokenFor } from './orders.ts';

/** A browser with a working store, a full one, or one that lets nobody near it. */
function browser(kind: 'open' | 'full' | 'blocked') {
  const kept = new Map<string, string>();
  const store = {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (kind === 'full') throw new DOMException('full', 'QuotaExceededError');
      kept.set(k, String(v));
    },
    removeItem: (k: string) => void kept.delete(k),
  };
  (globalThis as { window?: unknown }).window = {
    // With "block all site data" already naming localStorage throws.
    get localStorage() {
      if (kind === 'blocked') throw new DOMException('denied', 'SecurityError');
      return store;
    },
    dispatchEvent: () => true,
  };
  return kept;
}

beforeEach(() => {
  browser('open');
  clearCart();
});

test('the cart adds, changes and removes', () => {
  browser('open');
  addToCart('A', 2);
  addToCart('A', 1);
  addToCart('B', 1);
  assert.deepEqual(readCart(), [{ sku: 'A', quantity: 3 }, { sku: 'B', quantity: 1 }]);
  setCartQuantity('A', 5);
  removeFromCart('B');
  assert.deepEqual(readCart(), [{ sku: 'A', quantity: 5 }]);
  setCartQuantity('A', 0);
  assert.deepEqual(readCart(), []);
});

test('the cart takes no more of one motor than the shop accepts', () => {
  const service = readFileSync(new URL('../../shop-service/shop_service.py', import.meta.url), 'utf8');
  assert.equal(MAX_QUANTITY, Number(service.match(/^MAX_QTY_PER_LINE = (\d+)/m)?.[1]));
  browser('open');
  addToCart('A', 1000);
  assert.deepEqual(readCart(), [{ sku: 'A', quantity: MAX_QUANTITY }]);
  addToCart('A', 1);
  assert.deepEqual(readCart(), [{ sku: 'A', quantity: MAX_QUANTITY }]);
  setCartQuantity('A', 1000);
  assert.deepEqual(readCart(), [{ sku: 'A', quantity: MAX_QUANTITY }]);
  // Also a cart that was filled when more was allowed.
  window.localStorage.setItem('emotres.cart.v1', '[{"sku":"A","quantity":99}]');
  assert.deepEqual(readCart(), [{ sku: 'A', quantity: MAX_QUANTITY }]);
  for (const file of ['CartView', 'AddToCart']) {
    const view = readFileSync(new URL(`../components/${file}.tsx`, import.meta.url), 'utf8');
    assert.match(view, /MAX_QUANTITY/, file);
    assert.doesNotMatch(view, /\b(50|99)\b/, file);
  }
});

test('a cart with something we do not sell stops in the cart, where it can be removed', () => {
  assert.equal(readyForCheckout([{ net: 18300 }, { net: 21900 }]), true);
  assert.equal(readyForCheckout([{ net: 18300 }, { net: null }]), false);
  const view = readFileSync(new URL('../components/CartView.tsx', import.meta.url), 'utf8');
  assert.match(view, /readyForCheckout\(rows\) \? \(\s*<Link\s+href=\{`\$\{prefix\}\/checkout\/`\}/);
  // One says why it cannot be ordered, the other what to do about it.
  assert.equal(view.match(/quoteOnlyNote"?: ['"]/g)?.length, 3);
  assert.equal(view.match(/removeFirst"?: ['"]/g)?.length, 3);
});

test('a number can be deleted and typed anew', () => {
  assert.equal(typedQuantity('5', 50), 5);
  assert.equal(typedQuantity('75', 50), 50);
  assert.equal(typedQuantity('2.7', 50), 2);
  // Not yet a number. Taken for 1, "delete the 1, type 5" made it 15.
  for (const text of ['', '0', '-', '-3', 'x']) assert.equal(typedQuantity(text, 50), null, text);
  for (const file of ['CartView', 'AddToCart']) {
    const view = readFileSync(new URL(`../components/${file}.tsx`, import.meta.url), 'utf8');
    assert.match(view, /<QuantityInput/, file);
    assert.doesNotMatch(view, /Number\(e\.target\.value\) \|\| 1/, file);
  }
});

test('a browser that keeps nothing still has a cart, for as long as the page is open', () => {
  for (const kind of ['blocked', 'full'] as const) {
    browser(kind);
    clearCart();
    assert.deepEqual(readCart(), [], kind); // it used to throw here, on every page of the site
    addToCart('A', 2);
    assert.deepEqual(readCart(), [{ sku: 'A', quantity: 2 }], kind);
    clearCart();
    assert.deepEqual(readCart(), [], kind);
  }
});

test('an order that is placed is never lost to a browser that keeps nothing', () => {
  for (const kind of ['open', 'blocked', 'full'] as const) {
    browser(kind);
    rememberOrder(`EM-${kind}`, 'key');
    assert.equal(tokenFor(`EM-${kind}`), 'key', kind);
    assert.equal(readPlacedOrders()[0].reference, `EM-${kind}`);
  }
});
