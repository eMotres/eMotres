// Tests for the price and VAT engine. Run with:
//   node --test src/lib/pricing.test.ts
// Node strips the types itself (Node 24), so this needs no test dependency.
//
// The cases follow the acceptance list of the shop spec, §9.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  catalogPrices,
  euroToCents,
  formatEur,
  priceLine,
  resolveVat,
  vatConfig,
  vatOf,
  SI_STANDARD_VAT_BP,
} from './pricing.ts';

test('Slovenian delivery takes the standard 22 %', () => {
  const t = resolveVat({ destinationCountry: 'SI', customerType: 'consumer' });
  assert.equal(t.rateBp, SI_STANDARD_VAT_BP);
  assert.equal(t.kind, 'domestic');
});

test('the catalogue shows €150 net as €183.00 gross', () => {
  const p = catalogPrices(150);
  assert.equal(p.net, '€150.00');
  assert.equal(p.gross, '€183.00');
  assert.equal(p.grossCents, 18300);
});

test('an EU consumer pays the Slovenian rate while OSS is off', () => {
  assert.equal(vatConfig.ossActive, false, 'OSS must stay off until registered');
  const t = resolveVat({ destinationCountry: 'DE', customerType: 'consumer' });
  assert.equal(t.rateBp, SI_STANDARD_VAT_BP);
  assert.equal(t.kind, 'eu-consumer-origin');
});

test('an EU business with a VIES-validated ID is reverse charged', () => {
  const t = resolveVat({
    destinationCountry: 'DE',
    customerType: 'business',
    vatIdValidated: true,
  });
  assert.equal(t.rateBp, 0);
  assert.equal(t.kind, 'eu-business-reverse-charge');
});

test('a failed VIES check is never exempted automatically', () => {
  const failed = resolveVat({
    destinationCountry: 'DE',
    customerType: 'business',
    vatIdValidated: false,
  });
  assert.equal(failed.rateBp, SI_STANDARD_VAT_BP);
  assert.notEqual(failed.kind, 'eu-business-reverse-charge');

  const unchecked = resolveVat({
    destinationCountry: 'DE',
    customerType: 'business',
  });
  assert.equal(unchecked.rateBp, SI_STANDARD_VAT_BP);
});

test('a non-EU delivery is exempt only against proof, and stops for a human', () => {
  const t = resolveVat({ destinationCountry: 'US', customerType: 'consumer' });
  assert.equal(t.rateBp, 0);
  assert.equal(t.kind, 'export');
  assert.equal(t.requiresProofOfExport, true);
  assert.equal(t.requiresManualReview, true);
});

test('OSS without a configured rate asks for a human instead of guessing', () => {
  const saved = vatConfig.ossActive;
  vatConfig.ossActive = true;
  try {
    const t = resolveVat({ destinationCountry: 'DE', customerType: 'consumer' });
    assert.equal(t.rateBp, null);
    assert.equal(t.kind, 'manual');
    assert.equal(t.requiresManualReview, true);
  } finally {
    vatConfig.ossActive = saved;
  }
});

test('OSS with a configured rate uses the destination rate', () => {
  const savedActive = vatConfig.ossActive;
  vatConfig.ossActive = true;
  vatConfig.destinationRatesBp.DE = 1900;
  try {
    const t = resolveVat({ destinationCountry: 'DE', customerType: 'consumer' });
    assert.equal(t.rateBp, 1900);
    assert.equal(t.kind, 'eu-consumer-destination');
    assert.equal(vatOf(euroToCents(100), t.rateBp!), 1900);
  } finally {
    vatConfig.ossActive = savedActive;
    delete vatConfig.destinationRatesBp.DE;
  }
});

test('VAT is taken on the line total, not on each unit', () => {
  // 3 × €0.01 is 3 cents; 22 % of 3 cents rounds to 1, while 22 % of one cent
  // rounded first and then tripled would be 0. The line total is what the
  // invoice shows, so that is what we charge.
  const line = priceLine(1, 3, SI_STANDARD_VAT_BP);
  assert.equal(line.netCents, 3);
  assert.equal(line.vatCents, 1);
  assert.equal(line.grossCents, 4);
});

test('rounding is half away from zero', () => {
  assert.equal(vatOf(50, 2200), 11); // 11.0
  assert.equal(vatOf(25, 2200), 6);  // 5.5 -> 6
  assert.equal(euroToCents(0.145), 15);
});

test('two 40_12 at €150 net come to €366.00 in Slovenia', () => {
  const line = priceLine(euroToCents(150), 2, SI_STANDARD_VAT_BP);
  assert.equal(formatEur(line.netCents), '€300.00');
  assert.equal(formatEur(line.vatCents), '€66.00');
  assert.equal(formatEur(line.grossCents), '€366.00');
});
