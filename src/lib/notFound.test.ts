// The page behind a wrong or an old address. There is one for the whole site
// (404.html); it reads the language from the address the visitor asked for.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { locales } from '../i18n/locales.ts';

const page = new URL('../app/not-found.tsx', import.meta.url);
const view = new URL('../components/NotFoundView.tsx', import.meta.url);

test('a wrong address is answered in the language of the visitor, with a way on', () => {
  assert.ok(existsSync(page) && existsSync(view), 'the site has no page of its own for a wrong address');
  assert.match(readFileSync(page, 'utf8'), /title: 'Page not found'/);
  assert.match(readFileSync(page, 'utf8'), /robots: \{ index: false/);
  const source = readFileSync(view, 'utf8');
  for (const locale of locales) assert.match(source, new RegExp(`^  ${locale}: \\{`, 'm'), locale);
  assert.match(source, /localeFromPathname\(usePathname\(\)/);
  for (const path of ["'/shop/'", "'/contact-us/'", "'/'"]) assert.ok(source.includes(`localePath(${path}, locale)`), path);
});
