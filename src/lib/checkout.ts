// What the checkout page decides by itself. Everything about money is decided
// by shop-service; this is only about the form and what it says to the buyer.

import { normalisePhone, type Purpose } from './shopApi.ts';

export interface CheckoutForm {
  email: string;
  name: string;
  company: string;
  vatId: string;
  registrationNumber: string;
  purpose: Purpose | '';
  application: string;
  declared: boolean;
  phone: string;
  line1: string;
  line2: string;
  postcode: string;
  city: string;
  country: string;
  note: string;
}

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

/**
 * The fields that keep this order from being sent, in the order of the page.
 * A grey button that does not say why is where a buyer gives up: a phone number
 * without the country code looks complete to the one who typed it.
 */
export function missingDetails(
  form: CheckoutForm,
  { inEu, held }: { inEu: boolean; held: boolean },
): (keyof CheckoutForm)[] {
  const filled = (value: string, least = 1) => value.trim().length >= least;
  const complete: [keyof CheckoutForm, boolean][] = [
    ['company', filled(form.company, 2)],
    ...(inEu
      ? [['vatId', filled(form.vatId, 4)] as [keyof CheckoutForm, boolean]]
      : [['registrationNumber', filled(form.registrationNumber, 3)] as [keyof CheckoutForm, boolean]]),
    ['name', filled(form.name, 2)],
    ['phone', normalisePhone(form.phone) !== null],
    ['email', /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())],
    ['purpose', form.purpose !== ''],
    ['application', !held || filled(form.application, 3)],
    ['line1', filled(form.line1, 3)],
    ['postcode', filled(form.postcode)],
    ['city', filled(form.city)],
    ['country', form.country.length === 2],
    ['declared', form.declared],
  ];
  return complete.filter(([, ok]) => !ok).map(([field]) => field);
}
