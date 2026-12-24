// The root layout writes <html lang="en"> into every page, and the Chinese and
// Slovenian pages correct it once they run in the browser. A search engine, a
// translator or a screen reader that takes the file as it comes reads "English".
// Write the right language into the files after `next build`.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// folder -> htmlLang, as in src/i18n/locales.ts (compared in htmlLang.test.ts)
const LANGUAGES = { sl: 'sl', zh: 'zh-CN' };

const out = process.argv[2] ?? 'out';

function pagesIn(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap(entry => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return pagesIn(path);
    return entry.name.endsWith('.html') ? [path] : [];
  });
}

for (const [folder, lang] of Object.entries(LANGUAGES)) {
  const pages = pagesIn(join(out, folder));
  for (const page of pages) {
    const html = readFileSync(page, 'utf8');
    if (!/<html lang="[^"]*"/.test(html)) throw new Error(`${page} has no <html lang="...">`);
    writeFileSync(page, html.replace(/<html lang="[^"]*"/, `<html lang="${lang}"`));
  }
  console.log(`language ${lang}: ${pages.length} pages`);
}
