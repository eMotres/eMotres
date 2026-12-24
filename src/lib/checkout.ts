// What the checkout page decides by itself. Everything about money is decided
// by shop-service; this is only about the form and what it says to the buyer.

export type CheckoutStage = 'reading' | 'sending' | 'empty' | 'form';

/**
 * `reading`: the cart has not been read from the browser yet.
 * `sending`: the order exists and the cart is empty, the next page is on its way.
 */
export function checkoutStage(ready: boolean, lines: number, placing: boolean): CheckoutStage {
  if (!ready) return 'reading';
  if (lines === 0) return placing ? 'sending' : 'empty';
  return 'form';
}
