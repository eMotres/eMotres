// Catalogue invariants the shop depends on.
//
//   node --test src/lib/products.test.ts
//
// These are not tests of the motors. They are tests of the places where the
// same fact is written twice — a bare weight in the spec table and a packed
// weight in `packaging` — and would otherwise drift apart silently, with the
// customer paying a carrier rate for a parcel that is not the parcel.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { products, getProductBySku } from './products.ts';
import { products as productsSl } from './products.sl.ts';
import { efficiencyLabelZh } from './products.zh.ts';

/** The owner's rule, 2026-12-21: packed weight = bare motor + 20 g. */
const PACKAGING_ALLOWANCE_KG = 0.02;

function bareWeightKg(sku: string): number | null {
  const product = getProductBySku(sku);
  const row = product?.specs.find(sp => /^weight$/i.test(sp.label));
  if (!row) return null;
  const match = row.value.match(/([\d.]+)\s*kg/i);
  return match ? Number(match[1]) : null;
}

test('a packed parcel weighs the bare motor plus 20 g', () => {
  const measured = products.filter(p => p.packaging);
  assert.ok(measured.length > 0, 'no product has a parcel yet');

  for (const product of measured) {
    const bare = bareWeightKg(product.sku);
    assert.ok(
      bare !== null,
      `${product.sku} has a parcel weight but no bare weight in its specs`,
    );
    const expected = Number((bare + PACKAGING_ALLOWANCE_KG).toFixed(3));
    assert.equal(
      product.packaging!.weightKg,
      expected,
      `${product.sku}: parcel is ${product.packaging!.weightKg} kg, but ` +
        `${bare} kg bare + 20 g = ${expected} kg`,
    );
  }
});

test('a parcel is big enough to hold the motor it carries', () => {
  for (const product of products) {
    if (!product.packaging) continue;
    const dims = product.packaging;
    // The motor lies along the box: its length against the longest side, its
    // diameter against the other two. The specs state it either as "40 × 49 mm" (D×L) or as
    // an outer diameter and an active length.
    const dxl = product.specs.find(sp => /dimensions/i.test(sp.label))?.value;
    const od = product.specs.find(sp => /outer diameter/i.test(sp.label))?.value;
    const sizes = (dxl || od || '').match(/[\d.]+/g)?.map(Number) ?? [];
    assert.ok(sizes.length > 0, `${product.sku} has a parcel but no dimensions in its specs`);
    const down = (a: number, b: number) => b - a;
    const [diameter, length = diameter] = sizes;
    const motor = [diameter, diameter, length].sort(down);
    const box = [dims.lengthMm, dims.widthMm, dims.heightMm].sort(down);
    assert.ok(
      box.every((side, i) => side >= motor[i]),
      `${product.sku}: a ${box.join(' x ')} mm box does not hold a ${motor.join(' x ')} mm motor`,
    );
  }
});

test('a product the shop may sell has a price and a parcel', () => {
  // Either both, or the product is quote-only. A price without a parcel is a
  // Buy button whose delivery cannot be quoted; shop-service refuses the cart,
  // which is correct but arrives late — at checkout, in front of the customer.
  for (const product of products) {
    if (product.priceNetEur === undefined) continue;
    assert.ok(
      product.packaging,
      `${product.sku} is priced for online sale but has no packed parcel`,
    );
  }
});

test('an efficiency that is not shaft power over input power says what it is', () => {
  // The three stand in one table. A reader who divides 6,960 W by 8,104 W gets
  // 85.9 %, not the 90.3 % printed below it: that one is the motor alone.
  const watts = (text: string) => Number(text.replace(/[^\d.]/g, ''));
  let checked = 0;
  for (const { slug, performanceSpecs: table } of products) {
    if (table?.powerKind !== 'input') continue;
    for (const point of [table.continuous, table.peak]) {
      if (!point.shaftPower || !point.efficiency) continue;
      checked++;
      const divided = (100 * watts(point.shaftPower)) / watts(point.power);
      if (Math.abs(divided - parseFloat(point.efficiency)) < 0.5) continue;
      assert.match(
        table.efficiencyLabel ?? '', /motor alone/,
        `${slug}: ${point.shaftPower} of ${point.power} is ${divided.toFixed(1)} %, the table says ${point.efficiency}`,
      );
    }
  }
  assert.ok(checked >= 6);
});

test('every efficiency label is said in all three languages', () => {
  for (const { slug, performanceSpecs: table } of products) {
    if (!table?.efficiencyLabel) continue;
    assert.notEqual(efficiencyLabelZh(table.efficiencyLabel), efficiencyLabelZh(undefined), slug);
    const sl = productsSl.find(p => p.slug === slug)?.performanceSpecs?.efficiencyLabel;
    assert.match(sl ?? '', /^Izkoristek \(/, slug);
  }
});
