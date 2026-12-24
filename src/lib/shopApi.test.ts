import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ShopApiError, fetchOrder, normalisePhone } from './shopApi.ts';

/** What the page learns when the server answers this way. */
async function errorFor(status: number, body: string): Promise<ShopApiError> {
  const real = globalThis.fetch;
  globalThis.fetch = (async () => new Response(body, { status })) as typeof fetch;
  try {
    await fetchOrder('EM-1', 'token');
  } catch (err) {
    return err as ShopApiError;
  } finally {
    globalThis.fetch = real;
  }
  throw new Error('it did not fail');
}

test('trouble on our side is "try again later", never a refusal of the buyer', async () => {
  // nginx answers with a page of its own while the shop restarts or hangs.
  for (const status of [429, 500, 502, 503, 504]) {
    const err = await errorFor(status, '<html><h1>Bad Gateway</h1></html>');
    assert.deepEqual([err.status, err.message], [0, 'offline'], String(status));
  }
  assert.equal((await errorFor(500, '{"error": "internal error"}')).status, 0);
});

test('what the shop itself refuses keeps its reason', async () => {
  const missing = await errorFor(404, '{"error": "not found"}');
  assert.deepEqual([missing.status, missing.message], [404, 'not found']);
  const bad = await errorFor(400, '{"error": "a company name is required"}');
  assert.deepEqual([bad.status, bad.message], [400, 'a company name is required']);
  const changed = await errorFor(409, '{"error": "the total has changed", "quote": {"grossCents": 1}}');
  assert.equal(changed.quote?.grossCents, 1);
});

test('the order page says "not found" only when the shop has looked and found nothing', () => {
  const page = readFileSync(new URL('../components/OrderStatusView.tsx', import.meta.url), 'utf8');
  assert.match(page, /err\.status === 404 \? s\.notFound : s\.offline/);
});

test('the courier gets a number it can call', () => {
  for (const [typed, called] of [
    ['+386 40 123 456', '+38640123456'],
    ['0038640123456', '+38640123456'],
    // "(0)" is dialled only inside the country. With it nobody answers.
    ['+386 (0)40 123 456', '+38640123456'],
    ['0049 (0) 30 1234-567', '+49301234567'],
    ['+44(0)20 7946 0018', '+442079460018'],
    // Italy keeps the zero also from abroad.
    ['+39 (0)6 1234 5678', '+390612345678'],
  ]) {
    assert.equal(normalisePhone(typed), called, typed);
  }
  for (const typed of ['', '040 123 456', '(0)40 123 456', '+0 12', 'call me']) {
    assert.equal(normalisePhone(typed), null, typed);
  }
});
