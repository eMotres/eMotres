// The site is exported as it is: a picture reaches the visitor exactly as it
// lies in public/. Nothing makes it smaller on the way.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { pictureSize } from './pictureSize.ts';

const root = new URL('../', import.meta.url);
const open = new URL('../../public/', import.meta.url);
const list = (folder: URL) => readdirSync(folder, { recursive: true, encoding: 'utf8' }).map(f => f.replaceAll('\\', '/'));

/** What a page needs at most on a sharp screen; the largest photo has 256 kB. */
const LIMIT_KB = 300;

test('every picture on a page is there, and light enough for a phone', () => {
  const there = new Set(list(open));
  const used = new Map<string, string>();
  for (const file of list(root).filter(f => /\.tsx?$/.test(f) && !f.includes('.test.'))) {
    const text = readFileSync(new URL(file.replaceAll('[', '%5B').replaceAll(']', '%5D'), root), 'utf8');
    for (const [, path] of text.matchAll(/["'`]\/([^"'`$\n]+\.(?:png|jpe?g|webp|svg|gif|mp4))["'`]/g)) used.set(path, file);
  }
  assert.ok(used.size > 40, `${used.size} pictures found`);
  // Names are compared letter by letter: the server tells A from a, Windows does not.
  assert.deepEqual([...used].filter(([path]) => !there.has(path)), []);
  const heavy = [...used.keys()].filter(path => !path.endsWith('.mp4'))
    .map(path => [path, Math.round(statSync(new URL(path, open)).size / 1024)] as const)
    .filter(([, kb]) => kb > LIMIT_KB);
  assert.deepEqual(heavy, []);
});

test('a page keeps the place of a picture free until it has arrived', () => {
  const app = new URL('app/', root);
  const wrong: string[] = [];
  let checked = 0;
  for (const file of list(app).filter(f => f.endsWith('.tsx'))) {
    const text = readFileSync(new URL(file.replaceAll('[', '%5B').replaceAll(']', '%5D'), app), 'utf8');
    for (const [tag, path] of text.matchAll(/<(?:img|Image)\s[^>]*?\bsrc="(\/[^"]+)"[^>]*>/g)) {
      checked += 1;
      const stated = ['width', 'height'].map(name => Number(tag.match(new RegExp(`\\b${name}=\\{(\\d+)\\}`))?.[1]));
      const [width, height] = pictureSize(path);
      // Within a pixel or so: otherwise the text below the picture jumps.
      if (!(Math.abs(stated[0] * height / width - stated[1]) <= 1)) wrong.push(`${file}: ${path} is ${width} x ${height}, stated ${stated.join(' x ')}`);
    }
  }
  assert.ok(checked >= 50, `${checked} pictures checked`);
  assert.deepEqual(wrong, []);
});
