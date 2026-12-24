'use client';
import { localePath } from '@/i18n/locales';


import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { Product } from '@/lib/products';
import type { Locale } from '@/i18n/dictionaries';
import { MAX_QUANTITY, useCart } from '@/lib/cart';
import { catalogPrices } from '@/lib/pricing';
import { useStock } from '@/lib/stock';

const t = {
  en: {
    buy: 'Buy',
    added: 'In your cart',
    net: 'per motor, excluding VAT',
    companies: 'We sell to companies only. VAT and delivery are worked out at checkout.',
    quantity: 'Quantity',
    closed: 'Online ordering is not open yet.',
  },
  sl: {
    buy: 'Kupi',
    added: 'V vaši košarici',
    net: 'na motor, brez DDV',
    companies: 'Prodajamo samo podjetjem. DDV in dostava se izračunata ob zaključku nakupa.',
    quantity: 'Količina',
    closed: 'Spletno naročanje še ni odprto.',
  },
  zh: {
    buy: '购买',
    added: '已在购物车中',
    net: '每台，不含增值税',
    companies: '仅面向企业销售。增值税和运费在结账时计算。',
    quantity: '数量',
    closed: '在线订购尚未开放。',
  },
} as const;

/**
 * Add-to-cart control for a product the shop may actually sell.
 *
 * Render it only for a product with `priceNetEur`. A product without one is
 * quote-only by definition — shop-service refuses it — and must keep its
 * "Request a Quote" path instead.
 *
 * One button (owner, 2026-12-23): "Buy" puts the motor in the cart and opens the
 * cart; how to pay is chosen at checkout. With nothing in stock, or while online
 * ordering is closed, the button is there but cannot be pressed.
 */
export default function AddToCart({
  product,
  locale = 'en',
}: {
  product: Pick<Product, 'slug' | 'sku' | 'priceNetEur'>;
  locale?: Locale;
}) {
  const s = t[locale];
  const router = useRouter();
  const { items, add } = useCart();
  const [quantity, setQuantity] = useState(1);
  const stock = useStock(product.sku);

  if (product.priceNetEur === undefined) return null;

  const prices = catalogPrices(product.priceNetEur, locale);
  const inCart = items.find(i => i.sku === product.sku)?.quantity ?? 0;
  const cartHref = localePath('/cart/', locale);
  const most = Math.min(MAX_QUANTITY, stock?.onHand ?? 0);
  const canOrder = !!stock?.ordersOpen && most >= 1;

  function buy() {
    // Never more in the cart than there is on the shelf.
    const more = Math.min(quantity, most - inCart);
    if (more > 0) add(product.sku, more);
    router.push(cartHref);
  }

  return (
    <div className="rounded-xl border border-surface-tertiary bg-surface-secondary p-5">
      <div className="flex items-baseline gap-3 flex-wrap">
        <span className="text-2xl font-extrabold text-text-primary">{prices.net}</span>
        <span className="text-sm text-text-secondary">{s.net}</span>
      </div>
      <p className="text-xs text-text-secondary mt-1">{s.companies}</p>

      {canOrder && (
        <div className="flex items-center gap-3 mt-4 flex-wrap">
          <label className="text-sm text-text-secondary" htmlFor={`qty-${product.slug}`}>
            {s.quantity}
          </label>
          <input
            id={`qty-${product.slug}`}
            type="number"
            min={1}
            max={most}
            value={quantity}
            onChange={e => setQuantity(Math.max(1, Math.min(most, Number(e.target.value) || 1)))}
            className="w-20 rounded-lg border border-surface-tertiary bg-surface-primary px-3 py-2 text-text-primary"
          />
          {inCart > 0 && (
            <Link href={cartHref} className="text-brand font-semibold text-sm hover:underline">
              {s.added}: {inCart} →
            </Link>
          )}
        </div>
      )}
      <button
        type="button"
        onClick={buy}
        disabled={!canOrder}
        className="mt-4 w-full bg-brand text-white font-bold py-3 px-6 rounded-lg enabled:hover:bg-brand-dark transition-colors disabled:bg-surface-tertiary disabled:text-text-secondary disabled:cursor-not-allowed"
      >
        {s.buy}
      </button>
      {/* "Out of stock" is said above the price; this is the other reason. */}
      {stock && !stock.ordersOpen && most >= 1 && (
        <p className="text-xs text-text-secondary mt-2">{s.closed}</p>
      )}
    </div>
  );
}
