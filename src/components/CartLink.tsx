'use client';
import { localePath } from '@/i18n/locales';


import Link from 'next/link';
import type { Locale } from '@/i18n/dictionaries';
import { useCart } from '@/lib/cart';
import { shopOpenIn } from '@/lib/store';

const label = { en: 'Cart', sl: 'Košarica', zh: '购物车' } as const;

/**
 * Header cart link. Absent entirely while the shop is off, so the site looks
 * exactly as it does today until the shop is switched on.
 */
export default function CartLink({
  locale = 'en',
  onNavigate,
  className = '',
  compact = false,
}: {
  locale?: Locale;
  onNavigate?: () => void;
  className?: string;
  /** In the header: the icon alone where the row is narrow. */
  compact?: boolean;
}) {
  const { count, ready } = useCart();

  if (!shopOpenIn(locale)) return null;

  return (
    <Link
      href={localePath('/cart/', locale)}
      onClick={onNavigate}
      className={`relative inline-flex items-center gap-2 text-sm font-medium text-text-secondary hover:text-text-primary transition-colors ${className}`}
      aria-label={label[locale]}
    >
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"
        />
      </svg>
      <span className={compact ? 'hidden xl:inline' : undefined}>{label[locale]}</span>
      {/* Rendered only after the cart has been read, so the prerendered markup
          and the first client render agree. */}
      {ready && count > 0 && (
        <span className="min-w-5 h-5 px-1.5 rounded-full bg-brand text-white text-xs font-bold flex items-center justify-center">
          {count}
        </span>
      )}
    </Link>
  );
}
