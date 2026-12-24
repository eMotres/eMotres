// Names that are heard and not seen: a screen reader reads them to somebody
// who cannot tell from the picture what a button does.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { cartLabel } from './cart.ts';

const root = new URL('../', import.meta.url);
const read = (file: string) => readFileSync(new URL(file, root), 'utf8');

test('the cart in the header says how many pieces are in it', () => {
  assert.equal(cartLabel('en', 0), 'Cart');
  assert.equal(cartLabel('en', 3), 'Cart (3)');
  assert.equal(cartLabel('sl', 3), 'Košarica (3)');
  assert.equal(cartLabel('zh', 3), '购物车（3）');
  assert.match(read('components/CartLink.tsx'), /aria-label=\{cartLabel\(/);
});

test('the menu button is named in the language of the page', () => {
  const names = [...read('i18n/dictionaries.ts').matchAll(/^ *"?menu"?: ['"]([^'"]+)['"]/gm)].map(m => m[1]);
  assert.equal(new Set(names).size, 3, names.join());
  assert.match(read('components/Navbar.tsx'), /aria-label=\{t\.menu\}/);
});

test('no English names on Chinese and Slovenian pages', () => {
  const english: string[] = [];
  for (const locale of ['zh', 'sl']) {
    for (const file of readdirSync(new URL(`app/${locale}/`, root), { recursive: true, encoding: 'utf8' })) {
      if (!file.endsWith('.tsx')) continue;
      const path = `app/${locale}/${file.replaceAll('\\', '/')}`;
      const text = readFileSync(new URL(path.replaceAll('[', '%5B').replaceAll(']', '%5D'), root), 'utf8');
      for (const [, name] of text.matchAll(/\b(?:aria-label|alt|title|placeholder)=\{?["'`]([^"'`]+)["'`]/g)) {
        if (/\b(view|specifications|open|close|the|and|of|with|motors?\b(?! \d)|comparison|chart)\b/i.test(name.replace(/\$\{[^}]*\}|motorja?|motor \d/gi, ''))) {
          english.push(`${path}: ${name}`);
        }
      }
    }
  }
  assert.deepEqual(english, []);
});
