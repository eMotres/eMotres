'use client';
import { localePath } from '@/i18n/locales';


import { useState } from 'react';
import Link from 'next/link';
import type { Product } from '@/lib/products';
import type { Locale } from '@/i18n/dictionaries';
import { useCart } from '@/lib/cart';
import { catalogPrices } from '@/lib/pricing';
import { useStock } from '@/lib/stock';

const t = {
  en: {
    add: 'Add to cart',
    added: 'In your cart',
    view: 'Go to cart',
    net: 'per motor, excluding VAT',
    companies: 'We sell to companies only. VAT and delivery are worked out at checkout.',
    quantity: 'Quantity',
    outOfStock: 'You can order online as soon as motors are in stock.',
    closed: 'Online ordering is not open yet.',
    proforma: 'Request a proforma invoice',
    until: 'You pay nothing until you have our proforma invoice.',
    payment: 'Payment by bank transfer on our proforma invoice. The tax invoice follows after payment.',
  },
  sl: {
    add: 'Dodaj v košarico',
    added: 'V vaši košarici',
    view: 'Pojdite v košarico',
    net: 'na motor, brez DDV',
    companies: 'Prodajamo samo podjetjem. DDV in dostava se izračunata ob zaključku nakupa.',
    quantity: 'Količina',
    outOfStock: 'Spletno naročilo bo mogoče, ko bodo motorji na zalogi.',
    closed: 'Spletno naročanje še ni odprto.',
    proforma: 'Zahtevajte predračun',
    until: 'Dokler ne prejmete našega predračuna, ne plačate ničesar.',
    payment: 'Plačilo z bančnim nakazilom po našem predračunu. Račun izdamo po plačilu.',
  },
  zh: {
    add: '加入购物车',
    added: '已在购物车中',
    view: '前往购物车',
    net: '每台，不含增值税',
    companies: '仅面向企业销售。增值税和运费在结账时计算。',
    quantity: '数量',
    outOfStock: '有现货后即可在线订购。',
    closed: '在线订购尚未开放。',
    proforma: '索取形式发票',
    until: '收到我方形式发票之前，无需付款。',
    payment: '凭我方形式发票通过银行转账付款，付款后开具正式发票。',
  },
} as const;

/**
 * Add-to-cart control for a product the shop may actually sell.
 *
 * Render it only for a product with `priceNetEur`. A product without one is
 * quote-only by definition — shop-service refuses it — and must keep its
 * "Request a Quote" path instead.
 *
 * Without a motor on the shelf, or while online ordering is closed, there is no
 * button to press (owner, 2026-12-22). The service refuses such an order anyway;
 * this only says so before the customer has filled in a form.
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
  const stock = useStock(product.sku);

  if (product.priceNetEur === undefined) return null;

  const prices = catalogPrices(product.priceNetEur, locale);
  const inCart = items.find(i => i.sku === product.sku)?.quantity ?? 0;
  const cartHref = localePath('/cart/', locale);
  const most = Math.min(50, stock?.onHand ?? 0);
  const canOrder = !!stock?.ordersOpen && most >= 1;

  return (
    <div className="rounded-xl border border-surface-tertiary bg-surface-secondary p-5">
      <div className="flex items-baseline gap-3 flex-wrap">
        <span className="text-2xl font-extrabold text-text-primary">{prices.net}</span>
        <span className="text-sm text-text-secondary">{s.net}</span>
      </div>
      <p className="text-xs text-text-secondary mt-1">{s.companies}</p>
      <p className="text-xs text-text-secondary mt-1">{s.payment}</p>

      {canOrder ? (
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
      ) : (
        stock && (
          <div className="mt-4">
            <p className="text-sm font-semibold text-text-primary">
              {stock.onHand !== null && stock.onHand < 1 ? s.outOfStock : s.closed}
            </p>
            {/* A request, not an order: a person answers it and issues the
                proforma, so it needs neither stock nor open ordering. */}
            <Link
              href={`${localePath('/get-a-quote/', locale)}?proforma=${encodeURIComponent(product.sku)}`}
              className="mt-3 block text-center bg-brand text-white font-bold py-3 px-6 rounded-lg hover:bg-brand-dark transition-colors"
            >
              {s.proforma}
            </Link>
            <p className="text-xs text-text-secondary mt-2">{s.until}</p>
          </div>
        )
      )}
    </div>
  );
}
