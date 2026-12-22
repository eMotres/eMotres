import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (l: string, doc = 'terms') =>
  readFileSync(new URL(`../content/${doc}/${l}.md`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');

/** The kind of every block: heading with its number, bullet, step, paragraph. */
const shape = (md: string) =>
  md.split('\n').filter(l => l.trim() && !/^\*[^*]/.test(l)).map(l =>
    /^## (\d+)\./.exec(l)?.[1] ?? /^(#|-|\d+\.) /.exec(l)?.[1] ?? 'p');

test('the translations follow the English text block by block', () => {
  for (const doc of ['terms', 'delivery-returns', 'withdraw'])
    for (const locale of ['sl', 'zh'])
      assert.deepEqual(shape(read(locale, doc)), shape(read('en', doc)), `${doc} ${locale}`);
});

test('the figures in the terms are the same in every language', () => {
  const facts = ['7255691000', 'SI22399933', '+386 69 683 670', 'Kotnikova ulica 34', 'CPT', 'Incoterms 2020', 'CISG', '**14 ', '10 ', '60 '];
  for (const locale of ['en', 'sl', 'zh'])
    for (const fact of facts) assert.ok(read(locale).includes(fact), `${locale}: ${fact}`);
});
