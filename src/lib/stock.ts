import { useEffect, useState } from 'react';

import { SHOP_API } from './shopApi';

// What the shop says about one motor right now, read in the browser because the
// site is a static export. `null` means "no answer (yet)": never zero, and never
// a reason to let somebody order.

export interface StockInfo {
  /** Pieces on the shelf by the ERP, or null when nobody has told us. */
  onHand: number | null;
  /** False while the owner keeps online ordering closed, whatever is in stock. */
  ordersOpen: boolean;
}

interface StockAnswer {
  items?: { sku: string; onHand: number | null }[];
  ordersOpen?: boolean;
}

// Several parts of a page ask at once; one request answers them all.
let pending: Promise<StockAnswer | null> | null = null;

function fetchStock(): Promise<StockAnswer | null> {
  pending ??= fetch(`${SHOP_API}/stock`, { headers: { Accept: 'application/json' } })
    .then(res => (res.ok ? (res.json() as Promise<StockAnswer>) : null))
    .catch(() => null)
    .finally(() => setTimeout(() => (pending = null), 30_000));
  return pending;
}

export function useStock(sku: string): StockInfo | null {
  const [info, setInfo] = useState<StockInfo | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetchStock().then(data => {
      if (cancelled || !data?.items) return;
      const onHand = data.items.find(i => i.sku === sku)?.onHand;
      setInfo({
        onHand: typeof onHand === 'number' ? Math.floor(onHand) : null,
        ordersOpen: data.ordersOpen === true,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [sku]);
  return info;
}
