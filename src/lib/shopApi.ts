import type { Locale } from '@/i18n/locales';
// ─────────────────────────────────────────────────────────────────────────────
// Browser-side client for shop-service (see ../../shop-service/README.md).
//
// The site is a static export: there is no server here. Every amount shown on
// the checkout page is one the SERVICE computed — this file only carries the
// numbers, it never adds them up. The display-side engine in ./pricing.ts
// exists for catalogue pages, where no cart and no address are known yet.
// ─────────────────────────────────────────────────────────────────────────────

/** Same-origin in production; point it at a local service for development. */
export const SHOP_API: string =
  process.env.NEXT_PUBLIC_SHOP_API?.replace(/\/+$/, '') || '/api/shop';

export type CustomerType = 'consumer' | 'business';

export interface QuoteLine {
  sku: string;
  title: string;
  quantity: number;
  unitNetCents: number;
  netCents: number;
  vatCents: number;
  grossCents: number;
  onHand: number | null;
  leadTime?: string | null;
}

export interface QuoteShipping {
  service: string;
  estimatedDays: number | null;
  netCents: number;
  vatCents: number;
  grossCents: number;
}

export interface VatTreatment {
  rateBp: number | null;
  kind: string;
  reason: string;
  requiresProofOfExport?: boolean;
  requiresManualReview?: boolean;
}

export interface VatIdCheck {
  status: 'valid' | 'invalid' | 'unverified' | 'not-provided';
  country: string | null;
  number: string | null;
  name: string | null;
  address: string | null;
  detail: string;
}

export interface Quote {
  currency: string;
  lines: QuoteLine[];
  vatTreatment: VatTreatment;
  /** What VIES said about the VAT id, or null when none was given. */
  vatIdCheck: VatIdCheck | null;
  shipping: QuoteShipping | null;
  shippingError: string | null;
  netCents: number;
  vatCents: number;
  grossCents: number;
  netDisplay: string;
  grossDisplay: string;
  /** False whenever anything is unknown. Never charge a cart that is false. */
  payable: boolean;
  blockers: string[];
  /** Not empty: it can be ordered, but sales confirms it before anybody pays. */
  needsConfirmation: string[];
}

export type Purpose = 'integration' | 'resale' | 'own-use';

export interface QuoteRequest {
  lines: { sku: string; quantity: number }[];
  destinationCountry: string;
  destinationPostcode?: string;
  destinationCity?: string;
  customerType: CustomerType;
  /**
   * The VAT id as typed. Whether it earns a reverse charge is decided by the
   * service against VIES — the browser only passes the number along, and a
   * claim that it is already validated is ignored there on purpose.
   */
  vatId?: string;
  /** What the company does with the motors; decides whether sales looks first. */
  purpose?: Purpose;
}

export interface OrderRequest extends QuoteRequest {
  requestId: string;
  /** The total on the screen when the button was pressed. */
  agreedGrossCents: number;
  /** "I order for the company" — ticked by the buyer, never defaulted. */
  businessDeclaration: boolean;
  /** The version of the terms the checkout linked to. */
  termsVersion: string;
  customer: {
    email: string;
    name?: string;
    company?: string;
    vatId?: string;
    registrationNumber?: string;
    /** In what product or machine the motors will be used. */
    application?: string;
    phone?: string;
    address?: {
      line1?: string;
      line2?: string;
      postcode?: string;
      city?: string;
      country?: string;
    };
    note?: string;
    /** Which language the shop was being used in, so the mail matches it. */
    locale?: Locale;
  };
}

export interface OrderCreated {
  reference: string;
  accessToken: string;
  replay: boolean;
}

export interface OrderView {
  reference: string;
  status: string;
  customer?: { customerType?: CustomerType };
  /** When our confirmation was mailed; before that the order is only an offer. */
  confirmedAt: string | null;
  destinationCountry: string;
  currency: string;
  netCents: number;
  vatCents: number;
  grossCents: number;
  grossDisplay: string;
  /** Carriage, kept on the order so the lines and the total agree. */
  shipping: { service: string | null; netCents: number; vatCents: number; grossCents: number };
  vatTreatment: VatTreatment;
  payment: {
    /** The service decides: cards are on, the order is unpaid and still valid. */
    canPayByCard: boolean;
    state: 'pending' | 'processing' | 'authorised' | 'completed' | 'cancelled' | 'failed' | 'mismatch' | null;
    paidAt: string | null;
  };
  /** Papers the ERP issued and we have mailed. Absent while the shop prints its own proforma. */
  documents?: { id: string; kind: 'proforma' | 'commercial' | 'credit_note' | 'advance' | 'advance_credit'; number: string }[];
  /** Parcels as the ERP reports them; empty until one is booked. */
  shipments: {
    carrier: string | null;
    service: string | null;
    trackingNo: string | null;
    trackingUrl: string | null;
    status: 'preparing' | 'handed_over' | 'delivered' | 'exception';
    handedOverAt: string | null;
    deliveredAt: string | null;
  }[];
  /** Set once the customer has withdrawn; null while the contract stands. */
  withdrawal: {
    submittedAt: string;
    statement: string;
    statutory: boolean;
    /** False: sent with the reference and the e-mail only, so not surely by the buyer. */
    byOrderLink: boolean;
  } | null;
  createdAt: string;
  lines: {
    sku: string;
    title: string;
    quantity: number;
    net_cents: number;
    vat_cents: number;
    gross_cents: number;
  }[];
}

export interface Health {
  ok: boolean;
  /** True once AeroStator can answer "who is this token?" — see the README. */
  signInAvailable: boolean;
  cardPayments: boolean;
  ordersOpen: boolean;
}

/** The shop said no, and said why. Carries the service's own wording. */
export class ShopApiError extends Error {
  readonly status: number;
  /** With 409: the total has changed since it was shown, and this is the new one. */
  readonly quote?: Quote;
  constructor(status: number, message: string, quote?: Quote) {
    super(message);
    this.name = 'ShopApiError';
    this.status = status;
    this.quote = quote;
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${SHOP_API}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    });
  } catch {
    // A network failure is not "no VAT" or "free shipping": it is unknown.
    throw new ShopApiError(0, 'offline');
  }
  // Too many requests in a short time, or trouble on our side (nginx answers for
  // a shop that restarts or hangs). Nothing the buyer did: try again later.
  if (res.status === 429 || res.status >= 500) throw new ShopApiError(0, 'offline');
  const text = await res.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  if (!res.ok) {
    const msg =
      body && typeof body === 'object' && 'error' in body
        ? String((body as { error: unknown }).error)
        : `request failed (${res.status})`;
    throw new ShopApiError(res.status, msg, (body as { quote?: Quote } | null)?.quote);
  }
  return body as T;
}

export function health(): Promise<Health> {
  return call<Health>('/health');
}

/** Health, or null when the service cannot be reached. Never throws. */
export async function fetchHealthSafely(): Promise<Health | null> {
  try {
    return await health();
  } catch {
    return null;
  }
}

export function requestQuote(req: QuoteRequest): Promise<Quote> {
  return call<Quote>('/quote', { method: 'POST', body: JSON.stringify(req) });
}

export function placeOrder(req: OrderRequest, bearer?: string): Promise<OrderCreated> {
  return call<OrderCreated>('/orders', {
    method: 'POST',
    body: JSON.stringify(req),
    headers: bearer ? { Authorization: `Bearer ${bearer}` } : {},
  });
}

export interface WithdrawalRequest {
  reference: string;
  token?: string;
  name: string;
  email: string;
  note?: string;
  /** ZVPot-1 art. 138.a(3): the second, explicit step. Never defaulted to true. */
  confirm: true;
}

export interface WithdrawalReceipt {
  reference: string;
  /** Date AND time — the customer's proof they were inside the 14 days. */
  submittedAt: string;
  statement: string;
  /** False for a business order: there is no statutory right, and we say so. */
  statutory: boolean;
  replay: boolean;
}

/** Withdraw from a contract (ZVPot-1 art. 134, the function of art. 138.a). */
export function submitWithdrawal(body: WithdrawalRequest): Promise<WithdrawalReceipt> {
  return call<WithdrawalReceipt>('/withdrawals', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

/** One paper from the ERP, as a PDF. */
export function documentUrl(reference: string, token: string, id: string): string {
  return `${SHOP_API}/orders/${encodeURIComponent(reference)}/documents/${encodeURIComponent(id)}?token=${encodeURIComponent(token)}`;
}

/** The printable proforma for an order — the customer's own, behind their token. */
export function proformaUrl(reference: string, token: string, locale: Locale): string {
  return (
    `${SHOP_API}/orders/${encodeURIComponent(reference)}/proforma` +
    `?token=${encodeURIComponent(token)}&lang=${locale}`
  );
}

export function fetchOrder(reference: string, token: string): Promise<OrderView> {
  return call<OrderView>(
    `/orders/${encodeURIComponent(reference)}?token=${encodeURIComponent(token)}`,
  );
}

/** Open (or reopen) the card payment page for an order and say where it is. */
export async function startCardPayment(reference: string, token: string): Promise<string> {
  const { checkoutUrl } = await call<{ checkoutUrl: string }>(
    `/orders/${encodeURIComponent(reference)}/pay`,
    { method: 'POST', body: JSON.stringify({ token }) },
  );
  return checkoutUrl;
}

/** Eurosender's service codes in the names it uses itself; unknown ones as they are. */
export function serviceName(code: string | null, locale: Locale): string {
  const names: Record<string, [string, string]> = {
    selection: ['Standard', '标准快递'],
    flexi: ['Standard Flexi', '标准快递（灵活）'],
    regular_plus: ['Priority', '优先快递'],
    express: ['Priority Express', '特快专递'],
  };
  if (locale === 'sl') return ({ selection: 'Standardna dostava', flexi: 'Standardna dostava Flexi', regular_plus: 'Prednostna dostava', express: 'Prednostna hitra dostava' } as Record<string, string>)[code ?? ''] ?? (code ?? '');
  const pair = names[code ?? ''];
  return pair ? pair[locale === 'zh' ? 1 : 0] : (code ?? '');
}

/** The form a courier accepts, or null: +386 40 123 456 → +38640123456. */
export function normalisePhone(raw: string): string | null {
  // "+386 (0)40": that zero is dialled only inside the country. With it the
  // number is one nobody can call. Italy alone keeps it.
  const called = /^\s*(\+|00)\s*39/.test(raw) ? raw : raw.replace(/\(\s*0\s*\)/, '');
  const phone = called.replace(/[\s().\-/]/g, '').replace(/^00/, '+');
  return /^\+[1-9]\d{6,14}$/.test(phone) ? phone : null;
}

/**
 * A key that makes one checkout attempt idempotent. Generated once when the
 * checkout page opens and reused for every retry of that same cart, so a
 * double-clicked button or a retried request returns the first order instead
 * of creating a second one.
 */
export function newRequestId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}
