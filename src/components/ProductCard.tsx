import React from 'react';
import type { Locale } from '@/i18n/dictionaries';
import StockLine from '@/components/StockLine';
import { isSellableOnline } from '@/lib/store';
import type { Product } from '@/lib/products';

interface ProductCardProps {
  product: Product;
  imageUrl: string;
  title: string;
  price: string;
  productUrl: string;
  /** Already-localised badge text (e.g. 'sample' / '样品') supplied by the caller. */
  priceTag?: string;
  locale?: Locale;
}

// Title and price are already localised by the caller; only UI chrome is localised here.
const strings = {
  en: {
    order: 'View and order',
    details: 'View details',
    view: (title: string) => `View ${title}`,
  },
  sl: { order: 'Ogled in naročilo', details: 'Oglejte si podrobnosti', view: (title: string) => `Oglejte si ${title}` },
  zh: {
    order: '查看并订购',
    details: '查看详情',
    view: (title: string) => `查看 ${title}`,
  },
} as const;

const ProductCard: React.FC<ProductCardProps> = ({ product, imageUrl, title, price, productUrl, priceTag, locale = 'en' }) => {
  const t = strings[locale];
  return (
    <div className="group relative bg-surface-primary rounded-xl shadow-md hover:shadow-xl transition-all duration-300 flex flex-col items-center text-center overflow-hidden border border-surface-tertiary hover:-translate-y-1">
      {/* Plain <a> tag — bypasses Next.js router, works reliably everywhere */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a
        href={productUrl.endsWith('/') ? productUrl : productUrl + '/'}
        className="absolute inset-0 z-10"
        aria-label={t.view(title)}
      />
      <div className="w-full h-52 bg-surface-secondary flex items-center justify-center overflow-hidden select-none">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={title}
          draggable="false"
          className="w-full h-full object-contain p-4 group-hover:scale-105 transition-transform duration-300 pointer-events-none mix-blend-multiply"
        />
      </div>
      <div className="p-5 flex flex-col items-center flex-1 w-full">
        <h3 className="text-sm font-semibold text-text-primary leading-snug mb-3">{title}</h3>
        <p className="text-brand font-bold text-lg flex items-center gap-2">
          {price}
          {priceTag && (
            <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
              {priceTag}
            </span>
          )}
        </p>
        {/* Only the motors sold from stock have a stock to speak of. */}
        {product.priceNetEur !== undefined && (
          <StockLine sku={product.sku} expectedAfter={product.expectedAfter} locale={locale} className="mt-2" />
        )}
        <div className="mt-auto pt-4 w-full">
          <span className="block bg-brand text-white font-bold py-2 px-6 rounded-lg group-hover:bg-brand-dark transition-colors duration-300">
            {isSellableOnline(product, locale) ? t.order : t.details}
          </span>
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
