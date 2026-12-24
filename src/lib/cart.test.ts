import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { addToCart, clearCart, readCart, removeFromCart, setCartQuantity } from './cart.ts';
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
