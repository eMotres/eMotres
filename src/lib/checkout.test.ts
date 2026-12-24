import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkoutStage, missingDetails, type CheckoutForm } from './checkout.ts';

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

const COMPLETE: CheckoutForm = {
  email: 'buyer@example.com', name: 'Buyer', company: 'Example GmbH', vatId: 'DE123456789',
  registrationNumber: '', purpose: 'integration', application: '', declared: true,
  phone: '+386 40 123 456', line1: 'Street 1', line2: '', postcode: '1000', city: 'Ljubljana',
  country: 'SI', note: '',
};

test('the buyer is told which field keeps the order from being sent', () => {
  const eu = { inEu: true, held: false };
  assert.deepEqual(missingDetails(COMPLETE, eu), []);
  // Everything is filled in, and the button stayed grey without a word: this
  // is how most people write their own number.
  assert.deepEqual(missingDetails({ ...COMPLETE, phone: '040 123 456' }, eu), ['phone']);
  assert.deepEqual(missingDetails({ ...COMPLETE, email: 'buyer@example' }, eu), ['email']);
  assert.deepEqual(missingDetails({ ...COMPLETE, vatId: '', declared: false }, eu), ['vatId', 'declared']);
  // Outside the EU the company register takes the place of the VAT number.
  assert.deepEqual(missingDetails({ ...COMPLETE, vatId: '' }, { inEu: false, held: false }), ['registrationNumber']);
  // What the motors are for is asked in words only when sales has to look at the order.
  assert.deepEqual(missingDetails(COMPLETE, { inEu: true, held: true }), ['application']);
  assert.deepEqual(
    missingDetails({ ...COMPLETE, company: '', name: '', purpose: '', line1: '', postcode: '', city: '', country: '' }, eu),
    ['company', 'name', 'purpose', 'line1', 'postcode', 'city', 'country'],
  );
});

test('the page names the missing fields in every language', () => {
  assert.match(page, /missingDetails\(form, \{ inEu, held \}\)/);
  assert.equal(page.match(/^ {4}missing: '/gm)?.length, 3);
  assert.equal(page.match(/^ {4}tickBox: '/gm)?.length, 3);
});

test('without a country there is no price on its way', () => {
  const early = page.slice(page.indexOf('if (!ready || lines.length === 0 || !form.country)'));
  assert.match(early.slice(0, early.indexOf('return;')), /setPricing\(false\)/);
});
