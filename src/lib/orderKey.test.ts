import assert from 'node:assert/strict';
import { test } from 'node:test';

import { carriesOrderKey } from './orderKey.ts';

test('an order link with its key is recognised, other pages are not', () => {
  assert.equal(carriesOrderKey('https://emotres.com/order/?ref=EM-1&token=abc'), true);
  assert.equal(carriesOrderKey('?token=abc'), true);
  assert.equal(carriesOrderKey('https://emotres.com/order/?ref=EM-1'), false);
  assert.equal(carriesOrderKey('https://emotres.com/get-a-quote/?proforma=CIANO14%2040_12'), false);
});
