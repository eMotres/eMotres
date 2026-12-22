import type { Locale } from '../i18n/locales';
// ─────────────────────────────────────────────────────────────────────────────
// Price and VAT engine — shop spec v1, §2 and §4.
//
// Money is handled in integer euro cents everywhere. Never use a float for an
// amount: 0.1 + 0.2 is not 0.3, and a cent lost here is a cent that does not
// reconcile between the order, the payment provider and the invoice.
//
// This module decides the RATE and does the arithmetic. It deliberately does
// not decide whether we are allowed to use a regime — that is `vatConfig`
// below, which mirrors what MOTRES is actually registered for. The spec is
// explicit: destination rates are not switched on automatically.
// ─────────────────────────────────────────────────────────────────────────────

/** Slovenian standard rate. Our domestic sales and, until OSS, our EU B2C. */
export const SI_STANDARD_VAT_BP = 2200; // basis points = 22.00 %

export const EU_COUNTRIES = [
  'AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GR',
  'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PL', 'PT', 'RO',
  'SE', 'SI', 'SK',
] as const;

export type EuCountry = (typeof EU_COUNTRIES)[number];

export function isEu(country: string): country is EuCountry {
  return (EU_COUNTRIES as readonly string[]).includes(country.toUpperCase());
}

// ── What we are registered for ───────────────────────────────────────────────
// Change these ONLY against a real registration, with the owner's confirmation.
// Flipping ossActive without a registration number and a start date would make
// us charge foreign VAT we cannot remit.
export const vatConfig = {
  /** Union OSS registration. False until the registration and its start date
   *  are confirmed — see spec §4. */
  ossActive: false,

  /** Destination standard rates, in basis points, used only when ossActive.
   *  Intentionally EMPTY: these must be filled from the European Commission's
   *  published list on the day OSS starts, not from memory. An unknown rate
   *  resolves to 'manual' below rather than to a guess. */
  destinationRatesBp: {} as Partial<Record<EuCountry, number>>,
};

export type CustomerType = 'consumer' | 'business';

export interface VatContext {
  /** ISO-3166-1 alpha-2 of the DELIVERY address — not the billing address. */
  destinationCountry: string;
  customerType: CustomerType;
  /** Result of the VIES check. Undefined means "not checked yet". */
  vatIdValidated?: boolean;
}

export type VatTreatment = {
  /** Rate in basis points. null = we cannot decide automatically. */
  rateBp: number | null;
  kind:
    | 'domestic'
    | 'eu-consumer-origin'      // Slovenian rate under the €10,000 threshold
    | 'eu-consumer-destination' // destination rate under OSS
    | 'eu-business-reverse-charge'
    | 'export'
    | 'manual';
  /** Shown to staff and stored on the order as the reason for the rate. */
  reason: string;
  /** The order cannot be invoiced as exempt until this is on file. */
  requiresProofOfExport?: boolean;
  /** Checkout must stop and hand over to a human. */
  requiresManualReview?: boolean;
};

/**
 * Decide the VAT treatment of one order.
 *
 * The spec's rules, in order:
 *  - Slovenia: standard 22 %.
 *  - EU B2B: reverse charge ONLY on a VAT ID that VIES actually validated.
 *    A failed or unchecked ID is never exempted automatically — it falls back
 *    to the consumer treatment.
 *  - EU B2C: destination rate under OSS; until then the Slovenian rate under
 *    the €10,000 threshold regime. The threshold itself is counted across all
 *    channels and both calendar years, which this module cannot see — the
 *    backend owns that counter and flips `ossActive` when it is crossed.
 *  - Outside the EU: exempt as an export, but only against proof of exit. A
 *    foreign delivery address is not proof, so the order carries the flag and
 *    staff attach the document.
 */
export function resolveVat(ctx: VatContext): VatTreatment {
  const country = ctx.destinationCountry.toUpperCase();

  if (country === 'SI') {
    return {
      rateBp: SI_STANDARD_VAT_BP,
      kind: 'domestic',
      reason: 'Delivery within Slovenia — standard 22 % rate.',
    };
  }

  if (!isEu(country)) {
    return {
      rateBp: 0,
      kind: 'export',
      reason:
        'Delivery outside the EU — exempt as an export once proof of exit is on file.',
      requiresProofOfExport: true,
      requiresManualReview: true,
    };
  }

  if (ctx.customerType === 'business' && ctx.vatIdValidated === true) {
    return {
      rateBp: 0,
      kind: 'eu-business-reverse-charge',
      reason: `Intra-EU supply to a VIES-validated business in ${country} — reverse charge.`,
    };
  }

  if (!vatConfig.ossActive) {
    return {
      rateBp: SI_STANDARD_VAT_BP,
      kind: 'eu-consumer-origin',
      reason: `Delivery to ${country} under the €10,000 threshold — Slovenian 22 % applies.`,
    };
  }

  const destinationBp = vatConfig.destinationRatesBp[country as EuCountry];
  if (destinationBp === undefined) {
    return {
      rateBp: null,
      kind: 'manual',
      reason: `OSS is active but no rate is configured for ${country}.`,
      requiresManualReview: true,
    };
  }

  return {
    rateBp: destinationBp,
    kind: 'eu-consumer-destination',
    reason: `OSS — standard rate of the destination country ${country}.`,
  };
}

// ── Arithmetic ───────────────────────────────────────────────────────────────

/** Round half away from zero, the rule invoices use. */
function roundCents(value: number): number {
  return value < 0 ? -Math.round(-value) : Math.round(value);
}

/**
 * Decimal euros to cents.
 *
 * `euro * 100` is not exact in binary floating point — 0.145 * 100 is
 * 14.499999999999998, which would round DOWN to 14 and quietly lose a cent.
 * Snapping to four decimals first removes the representation error without
 * touching any amount a real price can take.
 */
export function euroToCents(euro: number): number {
  return roundCents(Number((euro * 100).toFixed(4)));
}

export function vatOf(netCents: number, rateBp: number): number {
  return roundCents((netCents * rateBp) / 10_000);
}

export interface LinePrice {
  netCents: number;
  vatCents: number;
  grossCents: number;
}

/**
 * Price one line. VAT is taken on the line total, not on the unit price, so
 * that the line matches what the invoice will show.
 */
export function priceLine(
  unitNetCents: number,
  quantity: number,
  rateBp: number,
): LinePrice {
  const netCents = unitNetCents * quantity;
  const vatCents = vatOf(netCents, rateBp);
  return { netCents, vatCents, grossCents: netCents + vatCents };
}

/** Format cents as a euro string, e.g. 18300 -> "€183.00". */
export function formatEur(cents: number, locale: Locale = 'en'): string {
  if (locale !== 'en' && locale !== 'zh') return new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', useGrouping: false }).format(cents / 100);
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return `${sign}€${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

/**
 * The two prices the catalogue must show (spec §2): the main one including
 * Slovenian VAT, and the net one clearly labelled as the business price.
 * A card price is never a promise that the invoice will be net — the checkout
 * decides that from the delivery address and the VIES result.
 */
export function catalogPrices(netEuro: number, locale: Locale = 'en'): {
  gross: string;
  net: string;
  grossCents: number;
  netCents: number;
} {
  const netCents = euroToCents(netEuro);
  const grossCents = netCents + vatOf(netCents, SI_STANDARD_VAT_BP);
  return {
    gross: formatEur(grossCents, locale),
    net: formatEur(netCents, locale),
    grossCents,
    netCents,
  };
}
