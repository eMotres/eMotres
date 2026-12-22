// Slovenian text overlay. Numeric measurements and commercial identifiers come from English.
import { products as sourceProducts, type Product } from './products.ts';
import text from './productText.sl.json' with { type: 'json' };
export type { Product, PerformanceSpecs } from './products';
const translations: Record<string, string> = text;
const unchanged = new Set(['slug', 'sku', 'erpSku', 'designation', 'imageUrl', 'url', 'stripePaymentLink', 'date', 'category', 'technology', 'powerKind', 'win', 'points', 'theirsPoints', 'packaging']);
function numbers(value: string): string {
  return value.replace(/\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+\.\d+/g, n => n.replaceAll('.', '#').replaceAll(',', '.').replaceAll('#', ','))
    .replace(/(\d)\s*%/g, '$1 %').replace(/€([\d.,]+)/g, '$1 €');
}
function overlay<T>(value: T, key = ''): T {
  if (unchanged.has(key)) return value;
  if (typeof value === 'string') return (translations[value] ?? numbers(value)) as T;
  if (Array.isArray(value)) return value.map(item => overlay(item)) as T;
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k,v]) => [k,overlay(v,k)])) as T;
  return value;
}
export const products: Product[] = sourceProducts.map(product => overlay(product));
export const productsSl = Object.fromEntries(products.map(product => [product.slug, product]));
export function localizeProduct(product: Product): Product { return productsSl[product.slug] ?? overlay(product); }
export function getProductBySlug(slug: string): Product | undefined { return productsSl[slug]; }
export function getProductBySku(sku: string): Product | undefined { return products.find(product => product.sku === sku); }
export function productTitleSl(slug: string, fallback: string): string { return productsSl[slug]?.title ?? fallback; }
