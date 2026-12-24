// The language written into the files of the site (ops/html-lang.mjs).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { localeConfig } from '../i18n/locales.ts';

const script = fileURLToPath(new URL('../../ops/html-lang.mjs', import.meta.url));
const page = (text: string) => `<!DOCTYPE html><html lang="en" class="inter"><body>${text}</body></html>`;

function site(files: Record<string, string>): string {
  const out = mkdtempSync(join(tmpdir(), 'site-'));
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(join(out, name, '..'), { recursive: true });
    writeFileSync(join(out, name), text);
  }
  return out;
}

test('a page says in its file which language it is in', () => {
  const files = ['index.html', 'shop/index.html', 'slovenia/index.html',
    ...localeConfig.filter(l => l.prefix).flatMap(l => [`${l.code}/index.html`, `${l.code}/shop/a/index.html`])];
  const out = site(Object.fromEntries(files.map(f => [f, page(`<p>${f}</p> <html lang="en">`)])));
  execFileSync(process.execPath, [script, out]);
  for (const file of files) {
    const want = localeConfig.find(l => l.prefix && file.startsWith(`${l.code}/`))?.htmlLang ?? 'en';
    // The rest of the page is as it was.
    assert.equal(readFileSync(join(out, file), 'utf8'), page(`<p>${file}</p> <html lang="en">`).replace('lang="en"', `lang="${want}"`), file);
  }
});

test('the build stops when a page has no language to correct', () => {
  const out = site({ 'zh/index.html': '<!DOCTYPE html><html><body></body></html>', 'sl/index.html': page('') });
  assert.throws(() => execFileSync(process.execPath, [script, out], { stdio: 'pipe' }), /zh.index\.html/);
  assert.throws(() => execFileSync(process.execPath, [script, site({ 'index.html': page('') })], { stdio: 'pipe' }));
});

test('the build of the site runs it', () => {
  const { scripts } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  assert.match(scripts.build, /next build && .*node ops\/html-lang\.mjs/);
  // "deploy" called next build alone, and sent the result to a host nobody visits.
  assert.equal(scripts.deploy, 'bash ops/deploy-site.sh');
  assert.match(readFileSync(new URL('../../ops/deploy-site.sh', import.meta.url), 'utf8'), /^ {2}npm run build$/m);
});
