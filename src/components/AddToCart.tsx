'use client';
import { localePath } from '@/i18n/locales';


import { useState } from 'react';
import Link from 'next/link';
import type { Product } from '@/lib/products';
import type { Locale } from '@/i18n/dictionaries';
import { useCart } from '@/lib/cart';
import { catalogPrices } from '@/lib/pricing';

const t = {
  en: {
    add: 'Add to cart',
    added: 'In your cart',
    view: 'Go to cart',
    inclVat: 'incl. 22 % VAT',
    net: 'net, business price',
    vatNote: 'The VAT actually charged is decided at checkout from your delivery address.',
    quantity: 'Quantity',
  },
  sl: {
  "add": "Dodaj v košarico",
  "added": "V vaši košarici",
  "view": "Pojdite v košarico",
  "inclVat": "z 22 % DDV",
  "net": "brez DDV, cena za podjetja",
  "vatNote": "Dejansko obračunani DDV se določi ob zaključku nakupa glede na vaš naslov za dostavo.",
  "quantity": "Količina"
},
  zh: {
    add: '加入购物车',
    added: '已在购物车中',
    view: '前往购物车',
    inclVat: '含 22% 增值税',
    net: '不含税，企业价格',
    vatNote: '实际收取的增值税在结账时根据您的收货地址确定。',
    quantity: '数量',
  },
} as const;

/**
 * Add-to-cart control for a product the shop may actually sell.
 *
 * Render it only for a product with `priceNetEur`. A product without one is
 * quote-only by definition — shop-service refuses it — and must keep its
 * "Request a Quote" path instead.
 */
export default function AddToCart({
  product,
  locale = 'en',
}: {
  product: Product;
  locale?: Locale;
}) {
  const s = t[locale];
  const { items, add } = useCart();
  const [quantity, setQuantity] = useState(1);

  if (product.priceNetEur === undefined) return null;

  const prices = catalogPrices(product.priceNetEur, locale);
  const inCart = items.find(i => i.sku === product.sku)?.quantity ?? 0;
  const cartHref = localePath('/cart/', locale);

  return (
    <div className="rounded-xl border border-surface-tertiary bg-surface-secondary p-5">
      <div className="flex items-baseline gap-3 flex-wrap">
        <span className="text-2xl font-extrabold text-text-primary">{prices.gross}</span>
        <span className="text-xs text-text-secondary">{s.inclVat}</span>
        <span className="text-sm text-text-secondary">
          · {prices.net} {s.net}
        </span>
      </div>
      <p className="text-xs text-text-secondary mt-1">{s.vatNote}</p>

      <div className="flex items-center gap-3 mt-4 flex-wrap">
        <label className="text-sm text-text-secondary" htmlFor={`qty-${product.slug}`}>
          {s.quantity}
        </label>
        <input
          id={`qty-${product.slug}`}
          type="number"
          min={1}
          max={99}
          value={quantity}
          onChange={e => setQuantity(Math.max(1, Math.min(99, Number(e.target.value) || 1)))}
          className="w-20 rounded-lg border border-surface-tertiary bg-surface-primary px-3 py-2 text-text-primary"
        />
        <button
          type="button"
          onClick={() => add(product.sku, quantity)}
          className="bg-brand text-white font-bold py-2 px-6 rounded-lg hover:bg-brand-dark transition-colors"
        >
          {s.add}
        </button>
        {inCart > 0 && (
          <Link href={cartHref} className="text-brand font-semibold text-sm hover:underline">
            {s.added} ({inCart}) → {s.view}
          </Link>
        )}
      </div>
    </div>
  );
}
