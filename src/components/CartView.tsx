'use client';
import { localeInfo } from '@/i18n/locales';


import Image from 'next/image';
import Link from 'next/link';
import type { Locale } from '@/i18n/dictionaries';
import QuantityInput from '@/components/QuantityInput';
import { MAX_QUANTITY, readyForCheckout, useCart } from '@/lib/cart';
import { getProductBySku } from '@/lib/products';
import { productTitleSl } from '@/lib/products.sl';
import { productTitleZh } from '@/lib/products.zh';
import { catalogPrices, formatEur } from '@/lib/pricing';

const t = {
  en: {
    title: 'Your cart',
    empty: 'Your cart is empty.',
    browse: 'Browse motors',
    remove: 'Remove',
    quantity: 'Quantity',
    each: 'each, net',
    subtotal: 'Goods, net of VAT',
    indicative: 'Delivery and the VAT that applies are added at checkout, once we know where this is going.',
    checkout: 'Continue to checkout',
    unknown: 'This product is no longer listed',
    unknownNote: 'It has been removed from the catalogue since you added it. Remove it to continue.',
    quoteOnlyNote: 'This motor is not sold online now. Remove it to continue, and ask us for a quote.',
    removeFirst: 'Remove the motor that cannot be ordered online to continue.',
    leadTime: 'Lead time',
  },
  sl: {
  "title": "Vaša košarica",
  "empty": "Vaša košarica je prazna.",
  "browse": "Oglejte si motorje",
  "remove": "Odstrani",
  "quantity": "Količina",
  "each": "na kos, brez DDV",
  "subtotal": "Blago brez DDV",
  "indicative": "Dostava in veljavni DDV se prištejeta ob zaključku nakupa, ko poznamo naslov za dostavo.",
  "checkout": "Nadaljujte na zaključek nakupa",
  "unknown": "Ta izdelek ni več v ponudbi",
  "unknownNote": "Odkar ste ga dodali, je bil odstranjen iz kataloga. Za nadaljevanje ga odstranite.",
  "quoteOnlyNote": "Tega motorja trenutno ne prodajamo prek spleta. Za nadaljevanje ga odstranite in nas prosite za ponudbo.",
  "removeFirst": "Za nadaljevanje odstranite motor, ki ga ni mogoče naročiti prek spleta.",
  "leadTime": "Dobavni rok"
},
  zh: {
    title: '您的购物车',
    empty: '购物车是空的。',
    browse: '浏览电机',
    remove: '移除',
    quantity: '数量',
    each: '单价，不含税',
    subtotal: '货品小计（不含增值税）',
    indicative: '运费及适用的增值税将在结账时根据收货地点计算。',
    checkout: '继续结账',
    unknown: '该产品已不在目录中',
    unknownNote: '自您加入购物车后，它已从目录中移除。请移除该项以继续。',
    quoteOnlyNote: '该电机目前不在线销售。请移除该项以继续，并向我们询价。',
    removeFirst: '请先移除无法在线订购的电机，然后继续。',
    leadTime: '交期',
  },
} as const;

export default function CartView({ locale = 'en' }: { locale?: Locale }) {
  const s = t[locale];
  const { items, ready, setQuantity, remove } = useCart();
  const { prefix } = localeInfo(locale);

  // Until the cart has been read from localStorage, show nothing rather than
  // "empty": an empty cart and an unread cart look the same and mean opposite
  // things.
  if (!ready) {
    return <div className="min-h-[40vh]" aria-busy="true" />;
  }

  if (items.length === 0) {
    return (
      <div className="text-center py-16">
        <p className="text-text-secondary mb-6">{s.empty}</p>
        <Link
          href={`${prefix}/shop/`}
          className="inline-block bg-brand text-white font-bold py-3 px-8 rounded-xl hover:bg-brand-dark transition-colors"
        >
          {s.browse}
        </Link>
      </div>
    );
  }

  const rows = items.map(item => {
    const product = getProductBySku(item.sku);
    const net = product?.priceNetEur !== undefined ? catalogPrices(product.priceNetEur, locale).netCents : null;
    return { item, product, net };
  });
  const subtotalNet = rows.reduce((sum, { net, item }) => sum + (net ?? 0) * item.quantity, 0);

  return (
    <div className="space-y-4">
      {rows.map(({ item, product, net }) => (
        <div
          key={item.sku}
          className="flex flex-wrap sm:flex-nowrap gap-4 items-start rounded-xl border border-surface-tertiary bg-surface-primary p-4"
        >
          <div className="w-16 h-16 sm:w-24 sm:h-24 shrink-0 bg-surface-secondary rounded-lg flex items-center justify-center overflow-hidden">
            {product && (
              <Image
                src={product.imageUrl}
                alt=""
                width={96}
                height={96}
                className="object-contain p-2 mix-blend-multiply"
              />
            )}
          </div>

          <div className="flex-1 min-w-0">
            {product ? (
              <Link
                href={`${prefix}/shop/${product.slug}/`}
                className="font-semibold text-text-primary hover:text-brand"
              >
                {locale === 'zh' ? productTitleZh(product.slug, product.title) : locale === 'sl' ? productTitleSl(product.slug, product.title) : product.title}
              </Link>
            ) : (
              <p className="font-semibold text-amber-800 dark:text-amber-400">{s.unknown}</p>
            )}
            <p className="text-xs text-text-secondary mt-0.5">{item.sku}</p>

            <p className="text-sm text-text-secondary mt-1">
              {net !== null ? `${formatEur(net, locale)} ${s.each}` : product ? s.quoteOnlyNote : s.unknownNote}
            </p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3">
              <label className="text-sm text-text-secondary" htmlFor={`cart-qty-${item.sku}`}>
                {s.quantity}
              </label>
              <QuantityInput
                id={`cart-qty-${item.sku}`}
                max={MAX_QUANTITY}
                value={item.quantity}
                onChange={quantity => setQuantity(item.sku, quantity)}
                className="w-20 rounded-lg border border-surface-tertiary bg-surface-primary px-3 py-1.5 text-text-primary"
              />
              <button
                type="button"
                onClick={() => remove(item.sku)}
                className="py-2 text-sm text-text-secondary hover:text-red-600"
              >
                {s.remove}
              </button>
            </div>
          </div>

          {net !== null && (
            <div className="w-full sm:w-auto text-right font-bold text-text-primary shrink-0">
              {formatEur(net * item.quantity, locale)}
            </div>
          )}
        </div>
      ))}

      <div className="rounded-xl border border-surface-tertiary bg-surface-secondary p-5">
        <div className="flex justify-between items-baseline">
          <span className="text-text-secondary">{s.subtotal}</span>
          <span className="text-xl font-extrabold text-text-primary">{formatEur(subtotalNet, locale)}</span>
        </div>
        <p className="text-xs text-text-secondary mt-2">{s.indicative}</p>
        {readyForCheckout(rows) ? (
          <Link
            href={`${prefix}/checkout/`}
            className="mt-4 block text-center bg-brand text-white font-bold py-3 px-8 rounded-xl hover:bg-brand-dark transition-colors"
          >
            {s.checkout}
          </Link>
        ) : (
          <p className="mt-4 text-sm font-semibold text-text-primary">{s.removeFirst}</p>
        )}
      </div>
    </div>
  );
}
