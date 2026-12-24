import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkoutStage } from './checkout.ts';

const page = readFileSync(new URL('../components/CheckoutView.tsx', import.meta.url), 'utf8');

test('a buyer who has just ordered is never told that the cart is empty', () => {
  assert.equal(checkoutStage(false, 0, false), 'reading');
  assert.equal(checkoutStage(true, 0, false), 'empty');
  assert.equal(checkoutStage(true, 2, false), 'form');
  assert.equal(checkoutStage(true, 2, true), 'form');
  // The order exists, the cart is empty, and the next page is still on its way:
  // opening the card payment takes seconds.
  assert.equal(checkoutStage(true, 0, true), 'sending');
  assert.match(page, /checkoutStage\(ready, items\.length, placing\)/);
  // Back from the payment page can restore this one exactly as it was left.
  assert.match(page, /e\.persisted && setPlacing\(false\)/);
});

test('without a country there is no price on its way', () => {
  const early = page.slice(page.indexOf('if (!ready || lines.length === 0 || !form.country)'));
  assert.match(early.slice(0, early.indexOf('return;')), /setPricing\(false\)/);
});
