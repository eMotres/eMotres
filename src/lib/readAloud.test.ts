// Names that are heard and not seen: a screen reader reads them to somebody
// who cannot tell from the picture what a button does.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (file: string) => readFileSync(new URL(file, root), 'utf8');

test('an error that appears on the page is read out', () => {
  let shown = 0;
  for (const view of ['CheckoutView', 'OrderStatusView', 'WithdrawView', 'ContactForm', 'QuoteForm']) {
    const text = read(`components/${view}.tsx`);
    // Where the page prints an error: {error}, {quoteError}, {placeError}
    for (const { index } of text.matchAll(/>\s*\{(?:error|\w+Error)\}\s*</g)) {
      shown += 1;
      assert.match(text.slice(Math.max(0, index - 260), index + 1), /role="alert"/, `${view}: ${text.slice(index, index + 30).trim()}`);
    }
  }
  assert.ok(shown >= 4, `${shown} errors found`);
});

test('the answers of the FAQ are in the page, open or closed', () => {
  // Left out until somebody clicked, they were in no file: not for a search
  // engine, not for "find in page". <details> also says that it can be opened.
  const text = read('components/FaqItem.tsx');
  assert.match(text, /<details[\s\S]*<summary[\s\S]*\{question\}[\s\S]*<\/summary>[\s\S]*\{answer\}[\s\S]*<\/details>/);
  assert.doesNotMatch(text, /&& |useState|'use client'/);
});
