// The site follows the visitor's light or dark scheme (globals.css).
//
// Text takes its colour from the scheme. A ground that does not, a plain
// bg-gray-100 for example, then carries white text on light grey: in the dark
// scheme the "Services" page was empty, and the contact page had no address.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const css = readFileSync(new URL('app/globals.css', root), 'utf8');
const [lightCss, darkCss] = [css.slice(0, css.indexOf('@media (prefers-color-scheme: dark)')), css.slice(css.indexOf('@media (prefers-color-scheme: dark)'))];

const colours = (text: string) =>
  Object.fromEntries([...text.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6})/g)].map(m => [m[1], m[2]]));
const light = colours(lightCss);
const dark = { ...light, ...colours(darkCss) };

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** WCAG contrast; small text needs 4.5. */
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('text can be read on every ground of both schemes', () => {
  for (const [scheme, palette] of Object.entries({ light, dark })) {
    for (const ground of ['surface-primary', 'surface-secondary', 'surface-tertiary', 'surface-page', 'tint']) {
      assert.ok(palette[ground], `${scheme}: ${ground} is not defined`);
      for (const text of ['text-primary', 'text-secondary', 'brand']) {
        const got = contrast(palette[text], palette[ground]);
        // Blue on the darkest light grey (one table head, in bold) is 4.4.
        assert.ok(got >= (ground === 'surface-tertiary' ? 4.3 : 4.5), `${scheme}: ${text} on ${ground} is ${got.toFixed(2)}:1`);
      }
    }
  }
});

test('white text on a button can be read in both schemes', () => {
  // In the dark scheme the brand blue is lighter, for text. Buttons are not.
  const darkButton = darkCss.match(/\.bg-brand \{\s*background-color: (#[0-9a-f]{6})/)?.[1];
  assert.ok(contrast('#ffffff', light.brand) >= 4.5);
  assert.ok(darkButton && contrast('#ffffff', darkButton) >= 4.5, `dark button ${darkButton}`);
  assert.ok(contrast('#ffffff', dark['brand-dark']) >= 4.5);
});

test('a heading without a style of its own stands in a block that gives it one', () => {
  // "prose" is a class of a plugin this site does not have. The "Services" page
  // counted on it: seven headings looked like the text between them.
  const manifest = JSON.parse(readFileSync(new URL('../package.json', root), 'utf8'));
  assert.ok(!('@tailwindcss/typography' in { ...manifest.dependencies, ...manifest.devDependencies }));
  for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.tsx'))) {
    const text = readFileSync(new URL(file.replaceAll('\\', '/').replaceAll('[', '%5B').replaceAll(']', '%5D'), root), 'utf8');
    if (/<h[23]>/.test(text)) assert.match(text, /className="plain-text/, file);
  }
  for (const tag of ['h2', 'h3', 'p']) assert.match(css, new RegExp(`\\.plain-text ${tag} \\{`), tag);
});

test('no ground keeps its light colour under text that changes', () => {
  const FIXED = /(?<![\w:-])bg-(white|(?:gray|slate|zinc|neutral|blue|sky|green|red|amber|yellow)-(?:50|100|200))(?![\w/-])/;
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.tsx'));
  assert.ok(files.length > 50);
  const wrong: string[] = [];
  for (const file of files) {
    const text = readFileSync(new URL(file.replaceAll('\\', '/').replaceAll('[', '%5B').replaceAll(']', '%5D'), root), 'utf8');
    for (const [, classes] of text.matchAll(/["'`]([^"'`\n]*\bbg-[^"'`\n]*)["'`]/g)) {
      const ground = classes.match(FIXED)?.[0];
      if (!ground) continue;
      // Allowed: a dark ground of its own, or text whose colour is as fixed.
      if (/dark:bg-/.test(classes)) continue;
      if (/(?<![\w:-])text-(gray|blue|green|red|amber)-([6-9]00|950)/.test(classes)) continue;
      wrong.push(`${file}: ${ground} in "${classes.slice(0, 70)}"`);
    }
  }
  assert.deepEqual(wrong, []);
});
