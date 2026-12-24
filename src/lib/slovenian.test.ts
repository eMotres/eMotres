import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { products as en } from './products.ts';
import { products as sl } from './products.sl.ts';
import { withdrawalStatement, shopErrorText } from './shopText.ts';

test('all Slovenian products retain commercial identifiers, prices, packaging and measured points', () => {
  assert.equal(sl.length, en.length);
  for (const original of en) {
    const translated = sl.find(product => product.slug === original.slug)!;
    assert.ok(translated);
    for (const key of ['sku', 'erpSku', 'designation', 'priceNetEur', 'packaging', 'imageUrl', 'stripePaymentLink'] as const) {
      assert.deepEqual(translated[key], original[key], `${original.slug}: ${key}`);
    }
    for (const key of ['dynoTest', 'dynoTestFoc', 'dynoTestNctrl'] as const) {
      assert.deepEqual(translated[key]?.points, original[key]?.points, `${original.slug}: ${key}`);
    }
    assert.notEqual(translated.description, original.description);
    assert.equal(Number(translated.price.replace(/[.€\s]/g, '').replace(',', '.')), Number(original.price.replace(/[€,\s]/g, '')));
  }
  assert.equal(en[0].specs.find(row => row.label === 'Weight')?.value, '0.125 kg');
});

test('receipt translation preserves reference, date, name, quantities and customer note', () => {
  const statement = `I hereby give notice that I withdraw from my contract of sale of the following goods: ${en[0].title} x 2. Order EM-TEST-1, ordered on 2026-12-22. Consumer: J. Novak. Note from the customer: Moja opomba. Keep this exact text.`;
  const translated = withdrawalStatement(statement, 'sl');
  assert.ok(translated.startsWith('Obveščam vas, da odstopam od pogodbe'));
  assert.ok(translated.includes(sl[0].title + ' x 2'));
  assert.ok(translated.includes('EM-TEST-1'));
  assert.ok(translated.includes('2026-12-22'));
  assert.ok(translated.includes('J. Novak.'));
  assert.ok(translated.endsWith('Moja opomba. Keep this exact text.'));
  assert.equal(withdrawalStatement(statement, 'en'), statement);
  assert.equal(withdrawalStatement('Unknown durable receipt template', 'sl'), 'Unknown durable receipt template');
});

test('known shop errors preserve quantities and SKU while English and Chinese remain unchanged', () => {
  const message = 'quantity for CIANO14 40_12 must be 1..25';
  assert.equal(shopErrorText(message, 'sl'), 'Količina za CIANO14 40_12 mora biti od 1 do 25.');
  assert.equal(shopErrorText(message, 'en'), message);
  assert.equal(shopErrorText(message, 'zh'), message);
});

test('no space stands before a full stop or a comma on any page', () => {
  const app = new URL('../app/', import.meta.url);
  const found: string[] = [];
  for (const file of readdirSync(app, { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.tsx'))) {
    const text = readFileSync(new URL(file.replaceAll('\\', '/').replaceAll('[', '%5B').replaceAll(']', '%5D'), app), 'utf8');
    for (const [hit] of text.matchAll(/[^>]{0,20}<\/(?:span|strong|em|b|a|Link|sup|sub)>\s+[.,;:!?](?=\s|<)/g)) found.push(`${file}: ${hit}`);
  }
  assert.deepEqual(found, []);
});
