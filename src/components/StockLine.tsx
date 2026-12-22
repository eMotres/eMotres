'use client';
import type { Locale } from '@/i18n/locales';

// How many motors are on the shelf, on a product page.
//
// The owner took the lead-time promise off these pages on 2026-12-21 and asked
// for the stock count instead. Two rules follow from where that number comes
// from — the ERP, and nowhere else:
//
//   * a quantity is printed only when it is above zero. The ERP has no goods
//     booked in yet, and sales open as soon as the factory ships, so "0 in
//     stock" would be both true and useless: it would talk a customer out of
//     an order we are happy to take.
//   * "the ERP did not answer" is not "nothing in stock". The service sends
//     null for that, and null prints nothing at all.
//
// The site is a static export, so this is read in the browser; until it
// arrives, and whenever it says nothing, the page simply has no such line.

import { useEffect, useState } from 'react';

import { SHOP_API } from '@/lib/shopApi';

interface StockRow {
  sku: string;
  onHand: number | null;
}

export default function StockLine({ sku, locale = 'en' }: { sku: string; locale?: Locale }) {
  const [onHand, setOnHand] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`${SHOP_API}/stock`, { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: StockRow[] } | null) => {
        if (cancelled || !data?.items) return;
        const row = data.items.find((i) => i.sku === sku);
        setOnHand(typeof row?.onHand === 'number' ? row.onHand : null);
      })
      .catch(() => {
        /* No answer is not zero: leave the line off the page. */
      });
    return () => {
      cancelled = true;
    };
  }, [sku]);

  if (onHand === null || onHand < 1) return null;

  const count = Math.floor(onHand);
  const text =
    locale === 'zh'
      ? `现货 ${count} 台`
      : locale === 'sl' ? `Na zalogi: ${count}` : `${count} in stock${count === 1 ? '' : ''}`;

  return (
    <div className="flex items-center gap-2 mt-4">
      <span className="w-2 h-2 rounded-full bg-green-500 inline-block" aria-hidden="true"></span>
      <span className="text-sm text-text-secondary">{text}</span>
    </div>
  );
}
