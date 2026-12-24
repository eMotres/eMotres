// Links from page to page: the page exists, it is in the language of the page
// the link stands on, and it is the page itself and not an old address of it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { localeFromPathname, localePath, PATHS_WITHOUT_LANGUAGE_TWINS, type Locale } from '../i18n/locales.ts';
import { products } from './products.ts';

const root = new URL('../', import.meta.url);
const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).map(f => f.replaceAll('\\', '/'));
const read = (file: string) =>
  readFileSync(new URL(file.replaceAll('[', '%5B').replaceAll(']', '%5D'), root), 'utf8');

const pages = new Set(files.filter(f => /^app\/(.*\/)?page\.tsx$/.test(f))
  .map(f => f.replace(/^app/, '').replace(/page\.tsx$/, ''))
  .flatMap(path => (path.includes('[slug]') ? products.map(p => path.replace('[slug]', p.slug)) : [path])));

/** The language a source file is written for; null when it serves them all. */
function languageOf(file: string): Locale | null {
  if (file.startsWith('app/')) return localeFromPathname(file.slice(3));
  return (file.match(/[./](en|sl|zh)\.(?:md|ts|json)$/)?.[1] as Locale | undefined) ?? null;
}

test('every link within the site leads to a page, in the language of the text it stands in', () => {
  assert.ok(pages.has('/shop/ciano-40-12/') && pages.has('/zh/shop/ciano-40-12/') && pages.has('/sl/'));
  const wrong: string[] = [];
  let checked = 0;
  for (const file of files.filter(f => /\.(tsx?|md)$/.test(f) && !f.includes('.test.'))) {
    const language = languageOf(file);
    const pattern = file.endsWith('.md') ? /\]\((\/[^)]*)\)/g : /\bhref["']?\s*[=:]\s*\{?\s*["'`](\/[^"'`]*)["'`]/g;
    for (const [, written] of read(file).matchAll(pattern)) {
      // TextPage leads the links of the long texts to the language of the page.
      const link = file.endsWith('.md') ? localePath(written, language!) : written;
      const path = link.split(/[?#]/)[0].replace(/\/?$/, '/');
      if (/\.\w{2,5}\/$/.test(path) || path.includes('${')) continue;
      checked += 1;
      if (!pages.has(path)) wrong.push(`${file}: no page ${link}`);
      else if (PATHS_WITHOUT_LANGUAGE_TWINS.some(old => old === path)) wrong.push(`${file}: old address ${link}`);
      else if (language && localeFromPathname(path) !== language) wrong.push(`${file}: other language ${link}`);
    }
  }
  assert.ok(checked > 60, `${checked} links checked`);
  assert.deepEqual(wrong, []);
});
