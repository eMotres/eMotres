'use client';
import { useEffect, useState } from 'react';

import type { Locale } from '@/i18n/locales';
import { useStock } from '@/lib/stock';

// How many motors are on the shelf and, when there are none, when we expect
// them (owner, 2026-12-21 and 2026-12-22).
//
//   * The quantity comes from the ERP and nowhere else, and is printed only
//     above zero.
//   * "The ERP did not answer" is not "nothing in stock": then no quantity and
//     no "out of stock" is claimed.
//   * An expected date that has passed is not printed. A promise nobody has
//     renewed is worse than none.

const DATE_LOCALE: Record<Locale, string> = { en: 'en-GB', sl: 'sl-SI', zh: 'zh-CN' };

const text = {
  en: {
    count: (n: number) => `${n} in stock`,
    none: 'Out of stock',
    expected: (d: string) => `Next motors expected after ${d}`,
    soon: (d: string) => `expected after ${d}`,
  },
  sl: {
    count: (n: number) => `Na zalogi: ${n}`,
    none: 'Ni na zalogi',
    expected: (d: string) => `Nove motorje pričakujemo po ${d}`,
    soon: (d: string) => `pričakujemo po ${d}`,
  },
  zh: {
    count: (n: number) => `现货 ${n} 台`,
    none: '暂时缺货',
    expected: (d: string) => `预计 ${d}之后到货`,
    soon: (d: string) => `预计 ${d}之后到货`,
  },
} as const;

export default function StockLine({
  sku,
  expectedAfter,
  locale = 'en',
  className = 'mt-4',
}: {
  sku: string;
  /** ISO date, from the product; see `expectedAfter` in products.ts. */
  expectedAfter?: string;
  locale?: Locale;
  className?: string;
}) {
  const stock = useStock(sku);
  // Today is known only in the browser: the page itself was built some days ago.
  const [ahead, setAhead] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAhead(!!expectedAfter && new Date().toISOString().slice(0, 10) <= expectedAfter);
  }, [expectedAfter]);

  const s = text[locale];
  const inStock = (stock?.onHand ?? 0) >= 1;
  const parts: string[] = [];
  if (inStock) parts.push(s.count(stock!.onHand!));
  else {
    if (stock?.onHand === 0) parts.push(s.none);
    if (ahead && expectedAfter) {
      const date = new Date(`${expectedAfter}T12:00:00Z`).toLocaleDateString(DATE_LOCALE[locale], {
        // Slovenian in figures: a month name would have to be declined after "po".
        day: 'numeric', month: locale === 'sl' ? 'numeric' : 'long', year: 'numeric', timeZone: 'UTC',
      }).replaceAll(' ', '\u00a0'); // a date does not break across lines
      parts.push(parts.length ? s.soon(date) : s.expected(date));
    }
  }
  if (parts.length === 0) return null;

  return (
    <p className={`text-sm text-text-secondary ${className}`}>
      {/* In the text, not beside it: in a narrow card the line wraps. */}
      <span
        className={`w-2 h-2 rounded-full inline-block align-middle mr-2 ${inStock ? 'bg-green-500' : 'bg-amber-500'}`}
        aria-hidden="true"
      />
      {parts.join(' · ')}
    </p>
  );
}
