// Generates catalogue.json, countries.json and terms.json of shop-service from
// the site's own data.
//
// The shop service must never scrape the website or keep its own copy of the
// prices: one source of truth, src/lib/products.ts, exported into the shape
// the service reads. Run after any catalogue change:
//
//   node --experimental-strip-types scripts/export-catalogue.ts
//
// Only products with a net price are sellable; the rest are exported too, with
// priceNetEur null, so the service can answer "this one is quote-only" instead
// of "unknown SKU".

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { products } from '../src/lib/products.ts';
import { COUNTRIES } from '../src/lib/countries.ts';
import { fillTerms, TERMS_DATE, TERMS_VERSION } from '../src/lib/terms.ts';
import { productTitleZh } from '../src/lib/products.zh.ts';
import { productTitleSl } from '../src/lib/products.sl.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outPath = join(here, '..', 'shop-service', 'catalogue.json');
const countriesPath = join(here, '..', 'shop-service', 'countries.json');

const items = products.map(p => ({
  sku: p.sku,
  slug: p.slug,
  title: p.title,
  /** The Chinese title, so a Chinese customer's paperwork is not half English. */
  titleZh: productTitleZh(p.slug, p.title),
  titleSl: productTitleSl(p.slug, p.title),
  /** Net EUR, excluding VAT. null = not sold online, quote only. */
  priceNetEur: p.priceNetEur ?? null,
  /** Item code in the ERP. Falls back to the catalogue SKU until the ERP
   *  codes are confirmed — the service only uses it to look up stock. */
  erpSku: p.erpSku ?? p.sku,
  /** Lead time, where the product still states one. The two motors on sale do
   *  not: the owner took that promise off the site on 2026-12-21, so the field
   *  is empty for them and nothing downstream prints it. */
  leadTime: p.status ?? null,
  inStock: p.inStock === true,
  /** Needed to quote a carrier rate. Unset until the packaging is measured. */
  packaging: p.packaging ?? null,
}));

const payload = {
  generatedAt: new Date().toISOString(),
  source: 'src/lib/products.ts',
  items,
};

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');

const sellable = items.filter(i => i.priceNetEur !== null).length;
console.log(
  `catalogue.json written: ${items.length} item(s), ${sellable} with a net price`,
);

// The documents print a country name, not a code: "Berlin, Germany" rather
// than "Berlin, DE". The names come from the same list the checkout offers,
// so a country cannot be selectable on the form and unknown on the proforma.
const countries = Object.fromEntries(
  COUNTRIES.map(c => [c.code, { en: c.en, sl: c.sl, zh: c.zh }]),
);
writeFileSync(
  countriesPath,
  JSON.stringify({ generatedAt: new Date().toISOString(), source: 'src/lib/countries.ts', countries }, null, 2) + '\n',
  'utf8',
);
console.log(`countries.json written: ${Object.keys(countries).length} countries`);

// The terms the checkout shows, for the copy in the order confirmation.
const termsDir = new URL('../src/content/terms/', import.meta.url);
const texts = Object.fromEntries(
  (['en', 'sl', 'zh'] as const).map(l => [l, fillTerms(readFileSync(new URL(`${l}.md`, termsDir), 'utf8'), l)]),
);
writeFileSync(
  new URL('../shop-service/terms.json', import.meta.url),
  JSON.stringify({ version: TERMS_VERSION, date: TERMS_DATE, source: 'src/content/terms', texts }, null, 2) + '\n',
  'utf8',
);
console.log(`terms.json written: version ${TERMS_VERSION}`);
