import { test } from 'node:test';
import assert from 'node:assert/strict';
import { yAxisFor } from './chartScale.ts';
import { products, type DynoPoint } from './products.ts';

const QUANTITIES = ['elecEff', 'sysEff', 'torque', 'pElec'] as const;

test('every bench chart starts at zero or above and has enough lines to read a value from', () => {
  let charts = 0;
  for (const product of products) {
    for (const [name, record] of Object.entries(product)) {
      const points = (record as { points?: DynoPoint[] } | undefined)?.points;
      if (!Array.isArray(points)) continue;
      for (const quantity of QUANTITIES) {
        const values = points.map(p => p[quantity]).filter((v): v is number => typeof v === 'number');
        if (values.length === 0) continue;
        const { min, max, step } = yAxisFor(values);
        const label = `${product.slug} ${name} ${quantity}: ${min}..${max} step ${step}`;
        assert.ok(min >= 0, label);
        assert.ok(max >= Math.max(...values), label);
        assert.ok(Math.round((max - min) / step) >= 4, label);
        charts++;
      }
    }
  }
  assert.ok(charts > 20, `${charts} charts`);
});

test('a meter that reads a little below zero at idle does not halve the chart', () => {
  assert.equal(yAxisFor([-2, 33, 1813]).min, 0);
  // A quantity that really goes below zero keeps its room.
  assert.ok(yAxisFor([-400, 0, 1000]).min <= -400);
});
