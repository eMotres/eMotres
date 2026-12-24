// The withdrawal page: every field has a name, every refusal is understood.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as shopText from './shopText.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('what the service answers to a withdrawal is said in the language of the page', () => {
  const service = read('../../shop-service/shop_service.py');
  const from = service.indexOf('reference = str(data.get("reference", ""))');
  const part = service.slice(from, service.indexOf('documents.withdrawal_statement(', from));
  // Python joins the pieces of a text by itself.
  const messages = [...part.matchAll(/raise Invalid\(\s*((?:"[^"]*"\s*)+)\)/g)]
    .map(([, pieces]) => [...pieces.matchAll(/"([^"]*)"/g)].map(m => m[1]).join(''));
  assert.equal(messages.length, 6);
  for (const message of messages) {
    assert.equal(shopText.withdrawalErrorText(message, 'en'), message);
    assert.match(shopText.withdrawalErrorText(message, 'zh') ?? '', /[一-龥]{4}/, message);
    assert.notEqual(shopText.withdrawalErrorText(message, 'sl') ?? message, message);
  }
  // Anything else is a fault of ours: the page then says where to write.
  assert.equal(shopText.withdrawalErrorText('internal error', 'zh'), null);
  assert.equal(shopText.withdrawalErrorText('internal error', 'sl'), null);
});

test('every field of the withdrawal has a label that belongs to it', () => {
  const view = read('../components/WithdrawView.tsx');
  const labels = [...view.matchAll(/<label htmlFor="([\w-]+)"/g)].map(m => m[1]);
  const fields = [...view.matchAll(/<(?:input|textarea)[^>]*?\sid="([\w-]+)"/g)].map(m => m[1]);
  assert.equal((view.match(/<label/g) ?? []).length, 4);
  assert.deepEqual(labels, fields);
  assert.equal(labels.length, 4);
});
