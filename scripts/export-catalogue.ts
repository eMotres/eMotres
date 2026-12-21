// Generates shop-service/catalogue.json from the site's product catalogue.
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

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { products } from '../src/lib/products.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outPath = join(here, '..', 'shop-service', 'catalogue.json');

const items = products.map(p => ({
  sku: p.sku,
  slug: p.slug,
  title: p.title,
  /** Net EUR, excluding VAT. null = not sold online, quote only. */
  priceNetEur: p.priceNetEur ?? null,
  /** Item code in the ERP. Falls back to the catalogue SKU until the ERP
   *  codes are confirmed — the service only uses it to look up stock. */
  erpSku: p.erpSku ?? p.sku,
  /** Shown in the cart, because nothing is on the shelf: everything is made
   *  to order and the lead time has to be stated before payment. */
  leadTime: p.status,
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
