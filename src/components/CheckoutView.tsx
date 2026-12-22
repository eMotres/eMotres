'use client';
import { localePath } from '@/i18n/locales';


import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { Locale } from '@/i18n/dictionaries';
import { useCart } from '@/lib/cart';
import { rememberOrder } from '@/lib/orders';
import { COUNTRIES } from '@/lib/countries';
import { getProductBySku } from '@/lib/products';
import { productTitleSl } from '@/lib/products.sl';
import { productTitleZh } from '@/lib/products.zh';
import { vatReason } from '@/lib/vatWording';
import { shopErrorText } from '@/lib/shopText';
import { formatEur } from '@/lib/pricing';
import {
  ShopApiError,
  fetchHealthSafely,
  newRequestId,
  normalisePhone,
  placeOrder,
  requestQuote,
  type CustomerType,
  type Quote,
} from '@/lib/shopApi';

const t = {
  en: {
    title: 'Checkout',
    empty: 'Your cart is empty.',
    browse: 'Browse motors',
    buyerHeading: 'Who is buying',
    consumer: 'Private person',
    business: 'Company',
    email: 'E-mail',
    emailNote: 'The order confirmation and the payment instructions go here.',
    name: 'Full name',
    company: 'Company name',
    vatId: 'EU VAT number',
    vatIdNote: 'Checked against VIES. A verified number in the delivery country is invoiced without VAT.',
    phone: 'Phone',
    phoneNote: 'With the country code, e.g. +386 40 123 456. The courier needs it.',
    deliveryHeading: 'Where it goes',
    line1: 'Street and number',
    line2: 'Additional address line',
    postcode: 'Postcode',
    city: 'City',
    country: 'Country',
    countryPick: 'Choose a country',
    note: 'Anything we should know',
    summary: 'Order summary',
    pricing: 'Pricing it…',
    goods: 'Goods, net',
    shipping: 'Delivery',
    vat: 'VAT',
    total: 'Total',
    noVat: 'no VAT',
    // Consumer Rights Directive 2011/83/EU art. 8(2): the button itself has to
    // say that ordering obliges the consumer to pay.
    place: 'Order with obligation to pay',
    placing: 'Placing the order…',
    needCountry: 'Choose a delivery country and we will price the delivery.',
    offline: 'The shop service cannot be reached right now, so nothing can be priced. Please try again, or write to sales@emotres.com.',
    blockedTitle: 'This order cannot be completed online',
    blockShipping: 'We cannot quote the delivery for this cart yet, so the total would not be the total.',
    blockVat: 'The VAT for this destination has to be set by a person.',
    blockManual: 'This destination needs a person to check the paperwork before we can invoice it.',
    blockedHelp: 'Send it to us as a quote request and we will come back with the full price, delivery included.',
    quoteInstead: 'Request a quote instead',
    paymentHeading: 'Payment',
    paymentNote: 'No payment is taken on this page yet. We create the order, confirm it by e-mail and send payment instructions — nothing is charged automatically.',
    paymentNoteCard: 'Nothing is charged on this page. On the next one you pay by card on Revolut’s secure page, or by bank transfer using the proforma invoice.',
    withdrawHeading: 'Your right to change your mind',
    withdrawBody: 'If you are buying as a consumer, you have 14 days from the day the motor reaches you to withdraw from this contract, without giving a reason. You bear the direct cost of sending the motor back. Buying as a business, this right does not apply.',
    withdrawLink: 'How to withdraw, and the model form',
    vatValid: 'VAT number verified',
    vatInvalid: 'VIES does not recognise this VAT number, so the order is invoiced with Slovenian VAT.',
    vatUnverified: 'VIES could not be reached, so the order is invoiced with VAT. Tell us and we will correct the invoice once the check goes through.',
    required: 'Fill in e-mail, name, phone with the country code, street, postcode, city and country.',
    leadTime: 'Lead time',
  },
  sl: {
  "title": "Zaključek nakupa",
  "empty": "Vaša košarica je prazna.",
  "browse": "Oglejte si motorje",
  "buyerHeading": "Kdo kupuje",
  "consumer": "Potrošnik (nakup za zasebne namene)",
  "business": "Podjetje",
  "email": "E-pošta",
  "emailNote": "Na ta naslov bomo poslali potrditev naročila in navodila za plačilo.",
  "name": "Ime in priimek",
  "company": "Naziv podjetja",
  "vatId": "Identifikacijska številka za DDV v EU",
  "vatIdNote": "Preverimo jo v sistemu VIES. Če je številka potrjena v državi dostave, račun izdamo brez DDV.",
  "phone": "Telefon",
  "phoneNote": "Z mednarodno klicno številko, npr. +386 40 123 456. Potrebuje jo dostavljavec.",
  "deliveryHeading": "Kam dostavimo",
  "line1": "Ulica in hišna številka",
  "line2": "Dodatna vrstica naslova",
  "postcode": "Poštna številka",
  "city": "Kraj",
  "country": "Država",
  "countryPick": "Izberite državo",
  "note": "Kaj nam želite sporočiti",
  "summary": "Povzetek naročila",
  "pricing": "Izračun cene …",
  "goods": "Blago brez DDV",
  "shipping": "Dostava",
  "vat": "DDV",
  "total": "Skupaj",
  "noVat": "brez DDV",
  "place": "Naročilo z obveznostjo plačila",
  "placing": "Oddajanje naročila …",
  "needCountry": "Izberite državo dostave, da izračunamo stroške dostave.",
  "offline": "Storitev trgovine trenutno ni dosegljiva, zato cene ni mogoče izračunati. Poskusite znova ali pišite na sales@emotres.com.",
  "blockedTitle": "Tega naročila ni mogoče zaključiti prek spleta",
  "blockShipping": "Za to košarico še ne moremo izračunati dostave, zato skupni znesek ne bi bil dokončen.",
  "blockVat": "DDV za ta namembni kraj mora določiti naša ekipa.",
  "blockManual": "Pred izdajo računa mora naša ekipa preveriti dokumentacijo za ta namembni kraj.",
  "blockedHelp": "Pošljite nam zahtevek za ponudbo in odgovorili vam bomo s celotno ceno, vključno z dostavo.",
  "quoteInstead": "Zahtevajte ponudbo",
  "paymentHeading": "Plačilo",
  "paymentNote": "Na tej strani še ne izvajamo plačil. Ustvarimo naročilo, ga potrdimo po e-pošti in pošljemo navodila za plačilo — ničesar ne zaračunamo samodejno.",
  "paymentNoteCard": "Na tej strani ne zaračunamo ničesar. Na naslednji strani lahko plačate s kartico na varni strani Revolut ali z bančnim nakazilom po predračunu.",
  "withdrawHeading": "Vaša pravica, da si premislite",
  "withdrawBody": "Če kupujete kot potrošnik, lahko v 14 dneh od prejema motorja odstopite od te pogodbe brez navedbe razloga. Neposredne stroške vračila motorja krijete sami. Pri nakupu kot podjetje ta pravica ne velja.",
  "withdrawLink": "Kako odstopiti od pogodbe in vzorčni obrazec",
  "vatValid": "Identifikacijska številka za DDV je potrjena",
  "vatInvalid": "Sistem VIES te identifikacijske številke za DDV ne prepozna, zato bomo račun izdali s slovenskim DDV.",
  "vatUnverified": "Sistem VIES ni bil dosegljiv, zato bomo račun izdali z DDV. Obvestite nas in po uspešnem preverjanju bomo račun popravili.",
  "required": "Vnesite e-poštni naslov, ime, telefon z mednarodno klicno številko, ulico, poštno številko, kraj in državo.",
  "leadTime": "Dobavni rok"
},
  zh: {
    title: '结账',
    empty: '购物车是空的。',
    browse: '浏览电机',
    buyerHeading: '购买方',
    consumer: '个人',
    business: '公司',
    email: '电子邮箱',
    emailNote: '订单确认与付款说明将发送至此邮箱。',
    name: '姓名',
    company: '公司名称',
    vatId: '欧盟增值税号',
    vatIdNote: '通过 VIES 核验。若该税号在收货国有效，则按不含增值税开具发票。',
    phone: '电话',
    phoneNote: '请包含国家代码，例如 +86 138 0013 8000。快递公司需要此号码。',
    deliveryHeading: '收货地址',
    line1: '街道及门牌号',
    line2: '地址补充行',
    postcode: '邮政编码',
    city: '城市',
    country: '国家/地区',
    countryPick: '请选择国家/地区',
    note: '其他需要我们了解的信息',
    summary: '订单摘要',
    pricing: '正在计算…',
    goods: '货品（不含税）',
    shipping: '运费',
    vat: '增值税',
    total: '合计',
    noVat: '不含增值税',
    place: '提交订单并承担付款义务',
    placing: '正在提交…',
    needCountry: '请选择收货国家/地区，我们将计算运费。',
    offline: '暂时无法连接商店服务，因此无法计算价格。请稍后重试，或发邮件至 sales@emotres.com。',
    blockedTitle: '该订单无法在线完成',
    blockShipping: '目前无法为此购物车报出运费，因此合计金额并不完整。',
    blockVat: '该目的地的增值税需要由人工确定。',
    blockManual: '该目的地需要人工核对单据后才能开具发票。',
    blockedHelp: '请改为提交询价，我们会回复含运费的完整价格。',
    quoteInstead: '改为提交询价',
    paymentHeading: '付款',
    paymentNote: '本页面暂不收取款项。我们会创建订单、通过邮件确认并发送付款说明，不会自动扣款。',
    paymentNoteCard: '本页面不收取款项。下一页您可以在 Revolut 的安全页面上用银行卡付款，或按形式发票进行银行转账。',
    withdrawHeading: '您的反悔权',
    withdrawBody: '若您以消费者身份购买，自收到电机之日起 14 天内可无理由撤销本合同。退货的直接运费由您承担。以企业身份购买时，此项权利不适用。',
    withdrawLink: '如何撤约，以及范本表格',
    vatValid: '增值税号已核验',
    vatInvalid: 'VIES 未能识别该增值税号，因此订单将按斯洛文尼亚增值税开具发票。',
    vatUnverified: '暂时无法连接 VIES，因此订单将含增值税开具。核验通过后请告知我们，我们会更正发票。',
    required: '请填写邮箱、姓名、电话（含国家代码）、街道、邮编、城市和国家/地区。',
    leadTime: '交期',
  },
} as const;

interface FormState {
  customerType: CustomerType;
  email: string;
  name: string;
  company: string;
  vatId: string;
  phone: string;
  line1: string;
  line2: string;
  postcode: string;
  city: string;
  country: string;
  note: string;
}

const EMPTY: FormState = {
  customerType: 'consumer',
  email: '',
  name: '',
  company: '',
  vatId: '',
  phone: '',
  line1: '',
  line2: '',
  postcode: '',
  city: '',
  country: '',
  note: '',
};

export default function CheckoutView({ locale = 'en' }: { locale?: Locale }) {
  const s = t[locale];
  const prefix = localePath('', locale);
  const router = useRouter();
  const { items, ready, clear } = useCart();

  const [form, setForm] = useState<FormState>(EMPTY);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [pricing, setPricing] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [signInAvailable, setSignInAvailable] = useState(false);
  const [cardPayments, setCardPayments] = useState(false);

  // One idempotency key per visit to this page: every retry of this cart
  // returns the first order instead of creating another one.
  const requestIdRef = useRef<string>('');

  const set = useCallback(
    <K extends keyof FormState>(key: K, value: FormState[K]) =>
      setForm(f => ({ ...f, [key]: value })),
    [],
  );

  useEffect(() => {
    fetchHealthSafely().then(h => {
      setSignInAvailable(!!h?.signInAvailable);
      setCardPayments(!!h?.cardPayments);
    });
  }, []);

  const lines = useMemo(
    () => items.map(i => ({ sku: i.sku, quantity: i.quantity })),
    [items],
  );

  // Re-price whenever something that can change the price changes. Debounced,
  // because a VAT id typed character by character would otherwise be a VIES
  // request per keystroke.
  useEffect(() => {
    if (!ready || lines.length === 0 || !form.country) {
      // Invalidate the external price immediately when its required inputs disappear.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setQuote(null);
      return;
    }
    let cancelled = false;
    setPricing(true);
    const timer = setTimeout(() => {
      requestQuote({
        lines,
        destinationCountry: form.country,
        destinationPostcode: form.postcode || undefined,
        destinationCity: form.city || undefined,
        customerType: form.customerType,
        vatId: form.customerType === 'business' ? form.vatId || undefined : undefined,
      })
        .then(q => {
          if (cancelled) return;
          setQuote(q);
          setQuoteError(null);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setQuote(null);
          setQuoteError(err instanceof ShopApiError && err.status === 0 ? s.offline : shopErrorText(String((err as Error).message), locale));
        })
        .finally(() => !cancelled && setPricing(false));
    }, 600);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [ready, lines, form.country, form.postcode, form.city, form.customerType, form.vatId, s.offline, locale]);

  if (!ready) return <div className="min-h-[40vh]" aria-busy="true" />;

  if (items.length === 0) {
    return (
      <div className="text-center py-16">
        <p className="text-text-secondary mb-6">{s.empty}</p>
        <Link
          href={`${prefix}/shop/`}
          className="inline-block bg-brand text-white font-bold py-3 px-8 rounded-xl hover:bg-brand-dark transition-colors"
        >
          {s.browse}
        </Link>
      </div>
    );
  }

  const detailsComplete =
    /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email) &&
    form.name.trim().length > 1 &&
    normalisePhone(form.phone) !== null &&
    form.line1.trim().length > 2 &&
    form.postcode.trim().length > 0 &&
    form.city.trim().length > 0 &&
    form.country.length === 2;

  const canPlace = !!quote?.payable && detailsComplete && !placing;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!canPlace || !quote) return;
    setPlacing(true);
    setPlaceError(null);
    try {
      const created = await placeOrder({
        requestId: requestIdRef.current || (requestIdRef.current = newRequestId()),
        lines,
        destinationCountry: form.country,
        destinationPostcode: form.postcode || undefined,
        destinationCity: form.city || undefined,
        customerType: form.customerType,
        vatId: form.customerType === 'business' ? form.vatId || undefined : undefined,
        customer: {
          email: form.email.trim(),
          name: form.name.trim(),
          company: form.company.trim() || undefined,
          vatId: form.vatId.trim() || undefined,
          phone: normalisePhone(form.phone) ?? undefined,
          address: {
            line1: form.line1.trim(),
            line2: form.line2.trim() || undefined,
            postcode: form.postcode.trim(),
            city: form.city.trim(),
            country: form.country,
          },
          note: form.note.trim() || undefined,
          locale,
        },
      });
      rememberOrder(created.reference, created.accessToken);
      clear();
      router.push(
        `${prefix}/order/?ref=${encodeURIComponent(created.reference)}&token=${encodeURIComponent(created.accessToken)}`,
      );
    } catch (err) {
      setPlaceError(
        err instanceof ShopApiError && err.status === 0 ? s.offline : shopErrorText(String((err as Error).message), locale),
      );
      setPlacing(false);
    }
  }

  const blockerText: Record<string, string> = {
    'shipping-unquoted': s.blockShipping,
    'vat-undetermined': s.blockVat,
    'manual-review': s.blockManual,
  };

  const field =
    'w-full rounded-lg border border-surface-tertiary bg-surface-primary px-3 py-2 text-text-primary';
  const labelCls = 'block text-sm font-semibold text-text-primary mb-1';

  return (
    <form onSubmit={submit} className="grid lg:grid-cols-[1fr_380px] gap-8 items-start">
      <div className="space-y-8">
        {/* ── who is buying ── */}
        <section className="rounded-xl border border-surface-tertiary bg-surface-primary p-6">
          <h2 className="text-lg font-extrabold text-text-primary mb-4">{s.buyerHeading}</h2>

          <div className="flex gap-3 mb-5">
            {(['consumer', 'business'] as CustomerType[]).map(kind => (
              <button
                key={kind}
                type="button"
                onClick={() => set('customerType', kind)}
                className={`px-4 py-2 rounded-lg font-semibold text-sm border transition-colors ${
                  form.customerType === kind
                    ? 'bg-brand text-white border-brand'
                    : 'bg-surface-primary text-text-secondary border-surface-tertiary hover:border-brand'
                }`}
              >
                {kind === 'consumer' ? s.consumer : s.business}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="co-email">{s.email} *</label>
              <input id="co-email" type="email" required autoComplete="email" className={field}
                value={form.email} onChange={e => set('email', e.target.value)} />
              <p className="text-xs text-text-secondary mt-1">{s.emailNote}</p>
            </div>
            <div>
              <label className={labelCls} htmlFor="co-name">{s.name} *</label>
              <input id="co-name" required autoComplete="name" className={field}
                value={form.name} onChange={e => set('name', e.target.value)} />
            </div>
            <div>
              <label className={labelCls} htmlFor="co-phone">{s.phone} *</label>
              <input id="co-phone" type="tel" required autoComplete="tel" className={field}
                value={form.phone} onChange={e => set('phone', e.target.value)} />
              <p className="text-xs text-text-secondary mt-1">{s.phoneNote}</p>
            </div>

            {form.customerType === 'business' && (
              <>
                <div>
                  <label className={labelCls} htmlFor="co-company">{s.company}</label>
                  <input id="co-company" autoComplete="organization" className={field}
                    value={form.company} onChange={e => set('company', e.target.value)} />
                </div>
                <div>
                  <label className={labelCls} htmlFor="co-vat">{s.vatId}</label>
                  <input id="co-vat" className={field} placeholder="SI12345678"
                    value={form.vatId} onChange={e => set('vatId', e.target.value)} />
                  <p className="text-xs text-text-secondary mt-1">{s.vatIdNote}</p>
                  {quote?.vatIdCheck && (
                    <p
                      className={`text-xs mt-1 ${
                        quote.vatIdCheck.status === 'valid' ? 'text-green-700' : 'text-amber-800'
                      }`}
                    >
                      {quote.vatIdCheck.status === 'valid'
                        ? `${s.vatValid}${quote.vatIdCheck.name ? ` — ${quote.vatIdCheck.name}` : ''}`
                        : quote.vatIdCheck.status === 'invalid'
                          ? s.vatInvalid
                          : s.vatUnverified}
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        </section>

        {/* ── where it goes ── */}
        <section className="rounded-xl border border-surface-tertiary bg-surface-primary p-6">
          <h2 className="text-lg font-extrabold text-text-primary mb-4">{s.deliveryHeading}</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="co-line1">{s.line1} *</label>
              <input id="co-line1" required autoComplete="address-line1" className={field}
                value={form.line1} onChange={e => set('line1', e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="co-line2">{s.line2}</label>
              <input id="co-line2" autoComplete="address-line2" className={field}
                value={form.line2} onChange={e => set('line2', e.target.value)} />
            </div>
            <div>
              <label className={labelCls} htmlFor="co-postcode">{s.postcode} *</label>
              <input id="co-postcode" required autoComplete="postal-code" className={field}
                value={form.postcode} onChange={e => set('postcode', e.target.value)} />
            </div>
            <div>
              <label className={labelCls} htmlFor="co-city">{s.city} *</label>
              <input id="co-city" required autoComplete="address-level2" className={field}
                value={form.city} onChange={e => set('city', e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="co-country">{s.country} *</label>
              <select id="co-country" required autoComplete="country" className={field}
                value={form.country} onChange={e => set('country', e.target.value)}>
                <option value="">{s.countryPick}</option>
                {COUNTRIES.map(c => (
                  <option key={c.code} value={c.code}>{c[locale]}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="co-note">{s.note}</label>
              <textarea id="co-note" rows={3} className={field}
                value={form.note} onChange={e => set('note', e.target.value)} />
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-surface-tertiary bg-surface-secondary p-6">
          <h2 className="text-lg font-extrabold text-text-primary mb-2">{s.paymentHeading}</h2>
          <p className="text-sm text-text-secondary">
            {cardPayments ? s.paymentNoteCard : s.paymentNote}
          </p>
        </section>

        {/* ZVPot-1 art. 130(1)(6) and (7): the consumer has to be told about
            the right of withdrawal and about bearing the return cost BEFORE
            they order. Leave out (6) and the 14 days become a year; leave out
            (7) and we pay the return carriage ourselves. */}
        <section className="rounded-xl border border-surface-tertiary bg-surface-secondary p-6">
          <h2 className="text-lg font-extrabold text-text-primary mb-2">{s.withdrawHeading}</h2>
          <p className="text-sm text-text-secondary">{s.withdrawBody}</p>
          <Link
            href={localePath('/withdraw/', locale)}
            className="mt-2 inline-block text-sm text-brand hover:underline"
          >
            {s.withdrawLink} →
          </Link>
        </section>
      </div>

      {/* ── summary ── */}
      <aside className="rounded-xl border border-surface-tertiary bg-surface-primary p-6 lg:sticky lg:top-24">
        <h2 className="text-lg font-extrabold text-text-primary mb-4">{s.summary}</h2>

        <ul className="space-y-3 mb-4">
          {items.map(i => {
            const line = quote?.lines.find(l => l.sku === i.sku);
            // The catalogue the service ships with is English. The site knows
            // the Chinese text for the same product, so the summary uses that
            // rather than showing an English title on a Chinese page.
            const product = getProductBySku(i.sku);
            const title =
              locale === 'zh' && product
                ? productTitleZh(product.slug, product.title)
                : locale === 'sl' && product ? productTitleSl(product.slug, product.title) : line?.title ?? product?.title ?? i.sku;
            return (
              <li key={i.sku} className="flex justify-between gap-3 text-sm">
                <span className="text-text-secondary">
                  {title} × {i.quantity}
                </span>
                <span className="text-text-primary font-semibold shrink-0">
                  {line ? formatEur(line.netCents, locale) : '—'}
                </span>
              </li>
            );
          })}
        </ul>

        {!form.country && <p className="text-sm text-text-secondary">{s.needCountry}</p>}

        {pricing && <p className="text-sm text-text-secondary">{s.pricing}</p>}

        {quoteError && !pricing && (
          <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
            {quoteError}
          </p>
        )}

        {quote && !pricing && (
          <div className="border-t border-surface-tertiary pt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-text-secondary">{s.goods}</span>
              <span className="text-text-primary">
                {formatEur(quote.lines.reduce((n, l) => n + l.netCents, 0), locale)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">{s.shipping}</span>
              <span className="text-text-primary">
                {quote.shipping ? formatEur(quote.shipping.netCents, locale) : '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">
                {s.vat}
                {quote.vatTreatment.rateBp === 0 && ` (${s.noVat})`}
                {!!quote.vatTreatment.rateBp && ` ${quote.vatTreatment.rateBp / 100}%`}
              </span>
              <span className="text-text-primary">{formatEur(quote.vatCents, locale)}</span>
            </div>
            <div className="flex justify-between text-lg font-extrabold text-text-primary border-t border-surface-tertiary pt-2">
              <span>{s.total}</span>
              <span>{locale === 'sl' ? formatEur(quote.grossCents, locale) : quote.grossDisplay}</span>
            </div>
            <p className="text-xs text-text-secondary">
              {vatReason(quote.vatTreatment.kind, form.country, locale, quote.vatTreatment.reason)}
            </p>
          </div>
        )}

        {quote && !quote.payable && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
            <p className="font-semibold text-amber-900 text-sm mb-2">{s.blockedTitle}</p>
            <ul className="list-disc pl-5 space-y-1 text-sm text-amber-900">
              {quote.blockers.map(b => (
                <li key={b}>{blockerText[b] ?? b}</li>
              ))}
            </ul>
            <p className="text-sm text-amber-900 mt-2">{s.blockedHelp}</p>
            <Link href={`${prefix}/get-a-quote/`} className="inline-block mt-3 font-semibold text-brand hover:underline">
              {s.quoteInstead} →
            </Link>
          </div>
        )}

        {placeError && (
          <p className="mt-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
            {placeError}
          </p>
        )}

        <button
          type="submit"
          disabled={!canPlace}
          className="mt-5 w-full bg-brand text-white font-bold py-3 px-6 rounded-xl hover:bg-brand-dark transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {placing ? s.placing : s.place}
        </button>
        {!detailsComplete && (
          <p className="text-xs text-text-secondary mt-2">{s.required}</p>
        )}
        {signInAvailable && (
          <p className="text-xs text-text-secondary mt-2">
            {locale === 'zh'
              ? '您也可以使用 AeroStator 账户登录后结账。'
              : locale === 'sl' ? 'Prijavite se lahko tudi s svojim računom AeroStator.' : 'You can also sign in with your AeroStator account.'}
          </p>
        )}
      </aside>
    </form>
  );
}
