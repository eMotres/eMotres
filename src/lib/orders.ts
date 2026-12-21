// Where the browser remembers the orders this person placed.
//
// The reference alone is not enough to read an order: shop-service wants the
// access token with it, and answers 404 without it. Keeping the pair here is
// what lets someone close the tab and still find their own order — and only
// their own.

'use client';

const KEY = 'emotres.orders.v1';
const MAX = 20;

export interface PlacedOrder {
  reference: string;
  accessToken: string;
  placedAt: string;
}

export function readPlacedOrders(): PlacedOrder[] {
  if (typeof window === 'undefined') return [];
  try {
    const data: unknown = JSON.parse(window.localStorage.getItem(KEY) || '[]');
    if (!Array.isArray(data)) return [];
    return data.filter(
      (o): o is PlacedOrder =>
        !!o && typeof o === 'object' &&
        typeof (o as PlacedOrder).reference === 'string' &&
        typeof (o as PlacedOrder).accessToken === 'string',
    );
  } catch {
    return [];
  }
}

export function rememberOrder(reference: string, accessToken: string): void {
  if (typeof window === 'undefined') return;
  const kept = readPlacedOrders().filter(o => o.reference !== reference);
  kept.unshift({ reference, accessToken, placedAt: new Date().toISOString() });
  window.localStorage.setItem(KEY, JSON.stringify(kept.slice(0, MAX)));
}

/** The token for a reference this browser placed, if it still has it. */
export function tokenFor(reference: string): string | null {
  return readPlacedOrders().find(o => o.reference === reference)?.accessToken ?? null;
}
