// What a chat or a social network shows when somebody shares a link to a page.
//
// Next takes the title and the description of the page itself, unless a layout
// above it states others. The layouts did: every shared page carried the title
// and the address of the home page, and a Chinese page the English text.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const app = new URL('../app/', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, app), 'utf8');

/** The text between the braces that follow `key:`. */
function block(text: string, key: string): string {
  const start = text.search(new RegExp(`\\b${key}: \\{`));
  if (start < 0) return '';
  let depth = 0;
  for (let i = text.indexOf('{', start); i < text.length; i += 1) {
    if (text[i] === '{') depth += 1;
    if (text[i] === '}' && (depth -= 1) === 0) return text.slice(start, i + 1);
  }
  throw new Error(`${key} does not end`);
}

/** Width and height from the head of a PNG or WebP file. */
function pictureSize(path: string): [number, number] {
  const file = readFileSync(new URL(`../../public${path}`, import.meta.url));
  if (file.toString('latin1', 1, 4) === 'PNG') return [file.readUInt32BE(16), file.readUInt32BE(20)];
  assert.equal(file.toString('latin1', 8, 12), 'WEBP', path);
  const kind = file.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [1 + file.readUIntLE(24, 3), 1 + file.readUIntLE(27, 3)];
  if (kind === 'VP8 ') return [file.readUInt16LE(26) & 0x3fff, file.readUInt16LE(28) & 0x3fff];
  const bits = file.readUInt32LE(21);
  return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)];
}

for (const layout of ['layout.tsx', 'sl/layout.tsx', 'zh/layout.tsx']) {
  test(`${layout} leaves title, text and address of a shared link to the page`, () => {
    const text = read(layout);
    const shared = block(text, 'openGraph');
    assert.match(shared, /siteName: ["']eMotres["']/);
    // A layout replaces the whole block of the one above it: the picture too.
    assert.match(shared, /images: \[/, 'no picture');
    for (const part of [shared, block(text, 'twitter')]) {
      assert.doesNotMatch(part, /\b(title|description):/);
      assert.doesNotMatch(part.replace(/images: \[[^\]]*\]/, ''), /\burl:/);
    }
    // A page that forgets its own address must not claim to be the home page.
    assert.doesNotMatch(text, /canonical:/);
  });
}

test('the size stated for a shared picture is the size of the picture', () => {
  let checked = 0;
  for (const file of readdirSync(app, { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.tsx'))) {
    const text = read(file.replaceAll('\\', '/').replaceAll('[', '%5B').replaceAll(']', '%5D'));
    for (const [, url, width, height] of block(text, 'openGraph').matchAll(
      /url: ([^,]+),\s*width: (\d+),\s*height: (\d+)/g)) {
      const path = url.match(/^["'](\/[^"']+)["']$/)?.[1];
      assert.ok(path, `${file}: one size for different pictures (${url})`);
      assert.ok(existsSync(new URL(`../../public${path}`, import.meta.url)), path);
      assert.deepEqual([Number(width), Number(height)], pictureSize(path), `${file}: ${path}`);
      checked += 1;
    }
  }
  assert.ok(checked >= 4, `${checked} pictures checked`);
});

for (const locale of ['', 'sl/', 'zh/']) {
  test(`${locale || 'en/'}shop: the path given to search engines is the path on the page`, () => {
    const text = read(`${locale}shop/%5Bslug%5D/page.tsx`);
    const stated = [...text.matchAll(/position: [12], name: '([^']+)', item: `\$\{SITE_URL\}([^`]+)`/g)]
      .map(([, name, path]) => [name, path]);
    const nav = text.slice(text.indexOf('{/* Breadcrumb */}'), text.indexOf('</nav>'));
    const shown = [...nav.matchAll(/<Link href="([^"]+)"[^>]*>([^<]+)<\/Link>/g)]
      .map(([, path, name]) => [name, path.replace(/\/?$/, '/')]);
    assert.equal(stated.length, 2);
    assert.deepEqual(stated, shown);
  });
}
