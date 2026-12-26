// Read the built site as a visitor, a search engine and a screen reader get it,
// and name what is wrong. Run it after `npm run build`:
//   node ops/check-site.mjs [out]
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import parser from 'next/dist/compiled/node-html-parser/index.js';

const { parse } = parser;
const SITE = 'https://emotres.com';
const LANGUAGES = { '': 'en', sl: 'sl', zh: 'zh-CN' };
const out = process.argv[2] ?? 'out';
const wrong = [];

/** The file behind an address of the site, or null. Letter by letter, as on the server. */
const names = new Set(readdirSync(out, { recursive: true, encoding: 'utf8' }).map(f => `/${f.replaceAll('\\', '/')}`));
function fileOf(address) {
  const path = decodeURI(address.replace(SITE, '').split(/[?#]/)[0]);
  if (path.endsWith('/')) return names.has(`${path}index.html`) ? `${path}index.html` : null;
  if (names.has(path) && !statSync(join(out, path)).isDirectory()) return path;
  return names.has(`${path}/index.html`) ? `${path}/index.html` : null;
}

const pages = [...names].filter(f => f.endsWith('/index.html') && !f.startsWith('/_not-found') && !f.startsWith('/404'));
const titles = new Map();

for (const file of pages) {
  const path = file.replace(/index\.html$/, '');
  const say = text => wrong.push(`${path}  ${text}`);
  const html = parse(readFileSync(join(out, file), 'utf8'));
  const all = selector => html.querySelectorAll(selector);
  const meta = name => all('meta').find(m => (m.getAttribute('name') ?? m.getAttribute('property')) === name)?.getAttribute('content');

  // Taken off the list of applications; it came back once with an older copy of the page.
  const written = readFileSync(join(out, file), 'utf8');
  if (/4287460/.test(written)) say('names an application that is not on our list');
  if (/European Patent Office|Evropsk\p{L}+ patentn\p{L}+ urad|欧洲专利局|\bEPO\b/u.test(written)) say('speaks for the patent office');

  // Language, title, address
  const lang = LANGUAGES[path.split('/')[1]] ?? 'en';
  if (html.querySelector('html')?.getAttribute('lang') !== lang) say(`says it is in "${html.querySelector('html')?.getAttribute('lang')}", not "${lang}"`);
  const title = all('head title').map(t => t.text.trim());
  if (title.length !== 1 || !title[0].includes('eMotres')) say(`title: ${JSON.stringify(title)}`);
  if (!meta('description')) say('no description');
  const canonical = all('link').find(l => l.getAttribute('rel') === 'canonical')?.getAttribute('href');
  const old = path === '/contact/'; // an old address, it names the page itself
  if (canonical !== SITE + path && !old) say(`gives its address as ${canonical}`);
  const twins = all('link').filter(l => l.getAttribute('rel') === 'alternate' && l.getAttribute('hreflang'));
  if (twins.length !== 3 && !old) say(`${twins.length} languages named`);
  for (const twin of twins) if (!fileOf(twin.getAttribute('href'))) say(`no page ${twin.getAttribute('href')}`);
  if (!old) {
    if (titles.has(`${lang} ${title[0]}`)) say(`same title as ${titles.get(`${lang} ${title[0]}`)}`);
    titles.set(`${lang} ${title[0]}`, path);
  }

  // What a shared link shows
  if (meta('og:title') !== title[0] && path.split('/').filter(Boolean).length > (lang === 'en' ? 0 : 1)) say(`shared as "${meta('og:title')}"`);
  if (meta('og:url') && meta('og:url') !== canonical) say(`shared with the address ${meta('og:url')}`);
  if (!meta('og:image') || !fileOf(meta('og:image'))) say(`shared with the picture ${meta('og:image')}`);
  if (meta('twitter:title') !== meta('og:title')) say(`on X: "${meta('twitter:title')}"`);

  // Links, pictures, scripts
  for (const a of all('a')) {
    const href = a.getAttribute('href') ?? '';
    if (/^(\/|https:\/\/emotres\.com)/.test(href) && !fileOf(href)) say(`dead link ${href}`);
    if (a.getAttribute('target') === '_blank' && !/noopener/.test(a.getAttribute('rel') ?? '') && !href.startsWith('/')) say(`link without noopener ${href}`);
  }
  for (const img of all('img')) {
    if (!fileOf(img.getAttribute('src') ?? '')) say(`no picture ${img.getAttribute('src')}`);
    if (img.getAttribute('alt') === undefined) say(`picture without a name ${img.getAttribute('src')}`);
  }
  for (const tag of all('script,iframe,img,link,video,source')) {
    const from = tag.getAttribute('src') ?? (/^(stylesheet|preload|preconnect|dns-prefetch|icon)$/.test(tag.getAttribute('rel') ?? '') ? tag.getAttribute('href') : null);
    if (from && /^(https?:)?\/\//.test(from) && !from.startsWith(SITE)) say(`loads ${from} before anybody agreed`);
  }
  for (const data of all('script').filter(s => s.getAttribute('type') === 'application/ld+json')) {
    try {
      const { url, itemListElement } = JSON.parse(data.rawText);
      for (const address of [url, ...(itemListElement ?? []).map(i => i.item)]) if (address && !fileOf(address === SITE ? `${SITE}/` : address)) say(`data for search engines name ${address}`);
    } catch { say('data for search engines cannot be read'); }
  }

  // Names for a screen reader
  const ids = all('[id]').map(e => e.getAttribute('id'));
  for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i))) say(`the id ${id} stands twice`);
  const labelled = new Set(all('label').map(l => l.getAttribute('for')).filter(Boolean));
  for (const field of all('input,textarea,select')) {
    if (field.getAttribute('type') === 'hidden' || field.closest('[aria-hidden="true"]')) continue;
    if (!field.getAttribute('aria-label') && !labelled.has(field.getAttribute('id')) && !field.closest('label')) say(`field without a name: ${field.getAttribute('name') ?? field.getAttribute('id') ?? field.rawTagName}`);
  }
  for (const button of all('button,a')) {
    if (!button.getAttribute('aria-label') && !button.text.trim() && !button.querySelector('img[alt]')) say(`${button.rawTagName} without a name: ${button.toString().slice(0, 80)}`);
  }
}

for (const [, address] of readFileSync(join(out, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)) {
  if (!fileOf(address)) wrong.push(`sitemap: no page ${address}`);
}
const missing = existsSync(join(out, '404.html')) ? parse(readFileSync(join(out, '404.html'), 'utf8')) : null;
if (missing?.querySelectorAll('head title').length !== 1) wrong.push(`404.html: ${missing?.querySelectorAll('head title').length ?? 'no file, no'} titles`);

const lines = [...new Set(wrong)];
console.log(lines.join('\n'));
console.log(`${pages.length} pages, ${lines.length} faults`);
process.exit(lines.length ? 1 : 0);
