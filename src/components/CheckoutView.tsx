'use client';
import { localeInfo, localePath } from '@/i18n/locales';


import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import type { Locale } from '@/i18n/dictionaries';
import { useCart } from '@/lib/cart';
import { checkoutStage, missingDetails, type CheckoutForm } from '@/lib/checkout';
import { quoteHref } from '@/lib/forms';
import { rememberOrder } from '@/lib/orders';
import { COUNTRIES } from '@/lib/countries';
import { getProductBySku } from '@/lib/products';
import { productTitleSl } from '@/lib/products.sl';
import { productTitleZh } from '@/lib/products.zh';
import { vatReason } from '@/lib/vatWording';
import { shopErrorText } from '@/lib/shopText';
import { formatEur } from '@/lib/pricing';
import { TERMS_VERSION } from '@/lib/terms';
import {
  ShopApiError,
  fetchHealthSafely,
  newRequestId,
  normalisePhone,
  placeOrder,
  startCardPayment,
  requestQuote,
  type Purpose,
  type Quote,
} from '@/lib/shopApi';

const t = {
  en: {
    empty: 'Your cart is empty.',
    browse: 'Browse motors',
    buyerHeading: 'Your company',
    email: 'E-mail',
    emailNote: 'The order confirmation and the payment instructions go here.',
    name: 'Contact person',
    company: 'Company name',
    vatId: 'EU VAT number',
    vatIdNote: 'We check it in VIES. It has to be valid in the delivery country.',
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
    // Said plainly, although Directive 2011/83/EU art. 8(2) asks it only for consumers.
    place: 'Order with obligation to pay',
    placing: 'Placing the order…',
    needCountry: 'Choose a delivery country and we will price the delivery.',
    offline: 'The shop service cannot be reached right now, so nothing can be priced. Please try again, or write to sales@emotres.com.',
    blockedTitle: 'This order cannot be completed online',
    blockShipping: 'We cannot quote the delivery for this cart yet, so the total would not be the total.',
    blockVat: 'The VAT for this destination has to be set by a person.',
    blockManual: 'This order needs a person to look at it first, for example because the VAT number is from another country than the delivery address.',
    blockedHelp: 'Send it to us as a quote request and we will come back with the full price, delivery included.',
    quoteInstead: 'Request a quote instead',
    paymentHeading: 'Payment',
    payTransfer: 'Bank transfer',
    payTransferNote: 'We e-mail you a proforma invoice with our bank details. The tax invoice follows after payment.',
    payCard: 'Company card',
    payCardNote: 'You pay on Revolut’s secure page. We never see the card number.',
    paymentNote: 'Nothing is charged on this page.',
    vatValid: 'VAT number verified',
    required: 'Fill in all the fields marked with *.',
    missing: 'Missing or not complete',
    tickBox: 'the box to tick above',
    companiesOnly: 'We sell to companies only. Buying as a private person? Write to sales@emotres.com.',
    vatIdNoteOther: 'If you have one.',
    regNo: 'Company registration number',
    regNoNote: 'As in your national company register.',
    purposeHeading: 'What the motors are for',
    purpose: {
      integration: 'We build them into our own product',
      resale: 'We resell them unchanged',
      'own-use': 'We use them ourselves, for example for tests or repairs',
    },
    application: 'What product or machine will they be used in?',
    applicationNote: 'For example: survey drone, 6 motors per drone.',
    declaration: 'I order for the company named above and for its business, and I accept the',
    terms: 'Terms & Conditions',
    noReexport: 'We will not sell or send these motors to Russia or Belarus.',
    request: 'Send the order request',
    requesting: 'Sending the request…',
    waitTitle: 'We confirm this order first',
    waitBody: 'Send it now and pay nothing yet. Our sales team checks it and sends you the proforma invoice, usually within two working days.',
    priceChanged: 'The total has changed since it was shown to you. Please look at the new total and press the button again.',
    blockVatRequired: 'Enter the EU VAT number of your company.',
    blockVatInvalid: 'VIES does not recognise this VAT number. Please check it.',
    blockVatUnverified: 'VIES is not answering at the moment, so we cannot check your VAT number. Please try again later.',
    blockStock: 'There are not enough motors in stock for this order.',
    blockClosed: 'Online ordering is not open yet.',
    blockCompanies: 'We sell to companies only.',
    blockCountry: 'We do not deliver online orders to this country.',
  },
  sl: {
    empty: 'Vaša košarica je prazna.',
    browse: 'Oglejte si motorje',
    buyerHeading: 'Vaše podjetje',
    email: 'E-pošta',
    emailNote: 'Na ta naslov bomo poslali potrditev naročila in navodila za plačilo.',
    name: 'Kontaktna oseba',
    company: 'Naziv podjetja',
    vatId: 'Identifikacijska številka za DDV v EU',
    vatIdNote: 'Preverimo jo v sistemu VIES. Veljavna mora biti v državi dostave.',
    phone: 'Telefon',
    phoneNote: 'Z mednarodno klicno številko, npr. +386 40 123 456. Potrebuje jo dostavljavec.',
    deliveryHeading: 'Kam dostavimo',
    line1: 'Ulica in hišna številka',
    line2: 'Dodatna vrstica naslova',
    postcode: 'Poštna številka',
    city: 'Kraj',
    country: 'Država',
    countryPick: 'Izberite državo',
    note: 'Kaj nam želite sporočiti',
    summary: 'Povzetek naročila',
    pricing: 'Izračun cene …',
    goods: 'Blago brez DDV',
    shipping: 'Dostava',
    vat: 'DDV',
    total: 'Skupaj',
    noVat: 'brez DDV',
    place: 'Naročilo z obveznostjo plačila',
    placing: 'Oddajanje naročila …',
    needCountry: 'Izberite državo dostave, da izračunamo stroške dostave.',
    offline: 'Storitev trgovine trenutno ni dosegljiva, zato cene ni mogoče izračunati. Poskusite znova ali pišite na sales@emotres.com.',
    blockedTitle: 'Tega naročila ni mogoče zaključiti prek spleta',
    blockShipping: 'Za to košarico še ne moremo izračunati dostave, zato skupni znesek ne bi bil dokončen.',
    blockVat: 'DDV za ta namembni kraj mora določiti naša ekipa.',
    blockManual: 'To naročilo mora najprej pregledati naša ekipa, na primer ker številka za DDV ni iz države dostave.',
    blockedHelp: 'Pošljite nam zahtevek za ponudbo in odgovorili vam bomo s celotno ceno, vključno z dostavo.',
    quoteInstead: 'Zahtevajte ponudbo',
    paymentHeading: 'Plačilo',
    payTransfer: 'Bančno nakazilo',
    payTransferNote: 'Po e-pošti vam pošljemo predračun z našimi bančnimi podatki. Račun izdamo po plačilu.',
    payCard: 'Službena kartica',
    payCardNote: 'Plačate na varni strani Revolut. Številke kartice nikoli ne vidimo.',
    paymentNote: 'Na tej strani ne zaračunamo ničesar.',
    vatValid: 'Identifikacijska številka za DDV je potrjena',
    required: 'Izpolnite vsa polja, označena z *.',
    missing: 'Manjka ali ni popolno',
    tickBox: 'potrditveno polje zgoraj',
    companiesOnly: 'Prodajamo samo podjetjem. Kupujete kot fizična oseba? Pišite na sales@emotres.com.',
    vatIdNoteOther: 'Če jo imate.',
    regNo: 'Matična številka podjetja',
    regNoNote: 'Kot je vpisana v vašem nacionalnem registru podjetij.',
    purposeHeading: 'Za kaj potrebujete motorje',
    purpose: {
      integration: 'Vgradimo jih v svoj izdelek',
      resale: 'Prodamo jih naprej nespremenjene',
      'own-use': 'Uporabimo jih sami, na primer za preizkuse ali popravila',
    },
    application: 'V katerem izdelku ali stroju bodo uporabljeni?',
    applicationNote: 'Na primer: dron za snemanje terena, 6 motorjev na dron.',
    declaration: 'Naročam v imenu zgoraj navedenega podjetja in za njegovo dejavnost ter sprejemam',
    terms: 'splošne pogoje',
    noReexport: 'Teh motorjev ne bomo prodali ali poslali v Rusijo ali Belorusijo.',
    request: 'Pošljite povpraševanje za naročilo',
    requesting: 'Pošiljanje povpraševanja …',
    waitTitle: 'To naročilo najprej potrdimo mi',
    waitBody: 'Pošljite ga zdaj in še ničesar ne plačajte. Naša prodaja ga pregleda in vam pošlje predračun, običajno v dveh delovnih dneh.',
    priceChanged: 'Skupni znesek se je spremenil, odkar smo vam ga prikazali. Preverite novi znesek in znova pritisnite gumb.',
    blockVatRequired: 'Vnesite identifikacijsko številko za DDV svojega podjetja.',
    blockVatInvalid: 'Sistem VIES te identifikacijske številke za DDV ne prepozna. Preverite jo.',
    blockVatUnverified: 'Sistem VIES trenutno ne odgovarja, zato vaše številke za DDV ne moremo preveriti. Poskusite znova pozneje.',
    blockStock: 'Na zalogi ni dovolj motorjev za to naročilo.',
    blockClosed: 'Spletno naročanje še ni odprto.',
    blockCompanies: 'Prodajamo samo podjetjem.',
    blockCountry: 'Spletnih naročil v to državo ne dostavljamo.',
  },
  zh: {
    empty: '购物车是空的。',
    browse: '浏览电机',
    buyerHeading: '贵公司信息',
    email: '电子邮箱',
    emailNote: '订单确认与付款说明将发送至此邮箱。',
    name: '联系人',
    company: '公司名称',
    vatId: '欧盟增值税号',
    vatIdNote: '我们将通过 VIES 核验。该税号须在收货国有效。',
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
    blockManual: '此订单需要先由人工审核，例如增值税号与收货国不一致。',
    blockedHelp: '请改为提交询价，我们会回复含运费的完整价格。',
    quoteInstead: '改为提交询价',
    paymentHeading: '付款',
    payTransfer: '银行转账',
    payTransferNote: '我们将附有银行账户信息的形式发票发送至您的邮箱，付款后开具正式发票。',
    payCard: '公司银行卡',
    payCardNote: '您在 Revolut 的安全页面上付款，我们不会看到您的卡号。',
    paymentNote: '本页面不收取款项。',
    vatValid: '增值税号已核验',
    required: '请填写所有带 * 的栏目。',
    missing: '尚未填写或不完整',
    tickBox: '上方的勾选框',
    companiesOnly: '我们仅面向企业销售。如以个人身份购买，请发邮件至 sales@emotres.com。',
    vatIdNoteOther: '如有，请填写。',
    regNo: '公司注册号',
    regNoNote: '以贵国公司登记机关的记录为准。',
    purposeHeading: '电机用途',
    purpose: {
      integration: '装入我们自己的产品',
      resale: '原样转售',
      'own-use': '自用，例如测试或维修',
    },
    application: '将用于什么产品或设备？',
    applicationNote: '例如：测绘无人机，每架 6 台电机。',
    declaration: '本人代表上述公司为其经营活动订购，并接受',
    terms: '条款与条件',
    noReexport: '我们不会将这些电机出售或运送至俄罗斯或白俄罗斯。',
    request: '提交订购申请',
    requesting: '正在提交申请…',
    waitTitle: '此订单需先由我们确认',
    waitBody: '请先提交，暂勿付款。销售人员审核后会向您发送形式发票，通常在两个工作日内。',
    priceChanged: '合计金额与先前显示的不同。请核对新的金额后再次点击按钮。',
    blockVatRequired: '请填写贵公司的欧盟增值税号。',
    blockVatInvalid: 'VIES 未能识别该增值税号，请核对。',
    blockVatUnverified: 'VIES 暂时没有响应，无法核验您的增值税号。请稍后重试。',
    blockStock: '现货数量不足以完成此订单。',
    blockClosed: '在线订购尚未开放。',
    blockCompanies: '我们仅面向企业销售。',
    blockCountry: '在线订单不向该国家或地区发货。',
  },
} as const;

const EMPTY: CheckoutForm = {
  email: '',
  name: '',
  company: '',
  vatId: '',
  registrationNumber: '',
  purpose: '',
  application: '',
  declared: false,
  phone: '',
  line1: '',
  line2: '',
  postcode: '',
  city: '',
  country: '',
  note: '',
};

const PURPOSES: Purpose[] = ['integration', 'resale', 'own-use'];

/**
 * Checkout for companies (owner, 2026-12-22: the shop sells to companies only).
 *
 * shop-service decides everything that matters: whether the company is real
 * (VIES), what VAT applies, and whether sales has to confirm the order before
 * anybody pays. This form only asks, and shows the answer.
 */
export default function CheckoutView({ locale = 'en' }: { locale?: Locale }) {
  const s = t[locale];
  const { prefix } = localeInfo(locale);
  const { items, ready, clear } = useCart();

  const [form, setForm] = useState<CheckoutForm>(EMPTY);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [pricing, setPricing] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [signInAvailable, setSignInAvailable] = useState(false);
  const [cardPayments, setCardPayments] = useState(false);
  const [payBy, setPayBy] = useState<'transfer' | 'card'>('transfer');

  // One idempotency key per visit to this page: every retry of this cart
  // returns the first order instead of creating another one.
  const requestIdRef = useRef<string>('');

  const set = useCallback(
    <K extends keyof CheckoutForm>(key: K, value: CheckoutForm[K]) =>
      setForm(f => ({ ...f, [key]: value })),
    [],
  );

  useEffect(() => {
    fetchHealthSafely().then(h => {
      setSignInAvailable(!!h?.signInAvailable);
      setCardPayments(!!h?.cardPayments);
    });
  }, []);

  const inEu = COUNTRIES.find(c => c.code === form.country)?.eu ?? true;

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
      setQuoteError(null);
      setPricing(false); // the answer that would have done it is no longer waited for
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
        customerType: 'business',
        vatId: form.vatId.trim() || undefined,
        purpose: form.purpose || undefined,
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
  }, [ready, lines, form.country, form.postcode, form.city, form.vatId, form.purpose, s.offline, locale]);

  // The browser's Back button can restore this page with the order still "being placed".
  useEffect(() => {
    const wake = (e: PageTransitionEvent) => e.persisted && setPlacing(false);
    window.addEventListener('pageshow', wake);
    return () => window.removeEventListener('pageshow', wake);
  }, []);

  const stage = checkoutStage(ready, items.length, placing);

  // The catalogue the service ships with is English. The site knows the name of
  // the same motor in the language of the page.
  const titleOf = (sku: string, english?: string) => {
    const product = getProductBySku(sku);
    if (product && locale === 'zh') return productTitleZh(product.slug, product.title);
    if (product && locale === 'sl') return productTitleSl(product.slug, product.title);
    return english ?? product?.title ?? sku;
  };

  if (stage === 'reading') return <div className="min-h-[40vh]" aria-busy="true" />;

  if (stage === 'sending') {
    return <p role="status" className="text-center text-text-secondary py-16">{s.placing}</p>;
  }

  if (stage === 'empty') {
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

  const held = !!quote?.needsConfirmation.length;
  const missing = missingDetails(form, { inEu, held });

  // Not while a new price is on its way: the button binds to the total shown.
  const canPlace = !!quote?.payable && missing.length === 0 && !placing && !pricing;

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
        customerType: 'business',
        vatId: form.vatId.trim() || undefined,
        purpose: form.purpose || undefined,
        agreedGrossCents: quote.grossCents,
        businessDeclaration: form.declared,
        termsVersion: TERMS_VERSION,
        customer: {
          email: form.email.trim(),
          name: form.name.trim(),
          company: form.company.trim(),
          vatId: form.vatId.trim() || undefined,
          registrationNumber: form.registrationNumber.trim() || undefined,
          application: form.application.trim() || undefined,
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
      requestIdRef.current = ''; // whatever is put in the cart from here on is another order
      if (payBy === 'card' && cardPayments) {
        // Refused while a person still has to confirm the order. The order page
        // says so, and offers the card again once it can be used.
        const page = await startCardPayment(created.reference, created.accessToken).catch(() => null);
        if (page) {
          window.location.assign(page);
          return;
        }
      }
      // A new document, not router.push: see openedWithOrderKey in lib/gtag.ts.
      window.location.assign(
        `${prefix}/order/?ref=${encodeURIComponent(created.reference)}&token=${encodeURIComponent(created.accessToken)}`,
      );
    } catch (err) {
      if (err instanceof ShopApiError && err.quote) setQuote(err.quote);
      setPlaceError(
        err instanceof ShopApiError && err.quote ? s.priceChanged : err instanceof ShopApiError && err.status === 0 ? s.offline : shopErrorText(String((err as Error).message), locale),
      );
      setPlacing(false);
    }
  }

  const blockerText: Record<string, string> = {
    'shipping-unquoted': s.blockShipping,
    'vat-undetermined': s.blockVat,
    'manual-review': s.blockManual,
    'vat-id-required': s.blockVatRequired,
    'vat-id-invalid': s.blockVatInvalid,
    'vat-id-unverified': s.blockVatUnverified,
    'out-of-stock': s.blockStock,
    'not-open': s.blockClosed,
    'companies-only': s.blockCompanies,
    'country-not-served': s.blockCountry,
  };

  const fieldName: Partial<Record<keyof CheckoutForm, string>> = {
    company: s.company,
    vatId: s.vatId,
    registrationNumber: s.regNo,
    name: s.name,
    phone: s.phone,
    email: s.email,
    purpose: s.purposeHeading,
    application: s.application.replace(/[?？]$/, ''),
    line1: s.line1,
    postcode: s.postcode,
    city: s.city,
    country: s.country,
    declared: s.tickBox,
  };

  const field =
    'w-full rounded-lg border border-surface-tertiary bg-surface-primary px-3 py-2 text-text-primary';
  const labelCls = 'block text-sm font-semibold text-text-primary mb-1';

  return (
    <form onSubmit={submit} className="grid lg:grid-cols-[1fr_380px] gap-8 items-start">
      <div className="space-y-8">
        {/* ── who is buying ── */}
        <section className="rounded-xl border border-surface-tertiary bg-surface-primary p-6">
          <h2 className="text-lg font-extrabold text-text-primary mb-1">{s.buyerHeading}</h2>
          <p className="text-sm text-text-secondary mb-5">{s.companiesOnly}</p>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="co-company">{s.company} *</label>
              <input id="co-company" required maxLength={200} autoComplete="organization" className={field}
                value={form.company} onChange={e => set('company', e.target.value)} />
            </div>
            {!inEu && (
              <div>
                <label className={labelCls} htmlFor="co-reg">{s.regNo} *</label>
                <input id="co-reg" required maxLength={60} className={field}
                  value={form.registrationNumber} onChange={e => set('registrationNumber', e.target.value)} />
                <p className="text-xs text-text-secondary mt-1">{s.regNoNote}</p>
              </div>
            )}
            <div className={inEu ? 'sm:col-span-2' : undefined}>
              <label className={labelCls} htmlFor="co-vat">{s.vatId}{inEu && ' *'}</label>
              <input id="co-vat" required={inEu} maxLength={32} className={field} placeholder="DE123456789"
                value={form.vatId} onChange={e => set('vatId', e.target.value)} />
              <p className="text-xs text-text-secondary mt-1">{inEu ? s.vatIdNote : s.vatIdNoteOther}</p>
              {quote?.vatIdCheck?.status === 'valid' && (
                <p className="text-xs mt-1 text-green-700 dark:text-green-400">
                  {s.vatValid}{quote.vatIdCheck.name ? `: ${quote.vatIdCheck.name}` : ''}
                </p>
              )}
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
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="co-email">{s.email} *</label>
              <input id="co-email" type="email" required autoComplete="email" className={field}
                value={form.email} onChange={e => set('email', e.target.value)} />
              <p className="text-xs text-text-secondary mt-1">{s.emailNote}</p>
            </div>
          </div>
        </section>

        {/* ── what for: a reseller, a builder and a user are different cases
            for packaging law and export papers ── */}
        <section className="rounded-xl border border-surface-tertiary bg-surface-primary p-6">
          <fieldset>
            <legend className="text-lg font-extrabold text-text-primary mb-4">{s.purposeHeading} *</legend>
            <div className="space-y-2">
              {PURPOSES.map(p => (
                <label key={p} className="flex items-start gap-3 text-sm text-text-primary cursor-pointer">
                  <input type="radio" name="co-purpose" required className="mt-1 accent-brand"
                    checked={form.purpose === p} onChange={() => set('purpose', p)} />
                  {s.purpose[p]}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-5">
            <label className={labelCls} htmlFor="co-application">{s.application}{held && ' *'}</label>
            <input id="co-application" required={held} maxLength={500} className={field}
              value={form.application} onChange={e => set('application', e.target.value)} />
            <p className="text-xs text-text-secondary mt-1">{s.applicationNote}</p>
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
          <div role="radiogroup" aria-label={s.paymentHeading} className="space-y-3 mb-3">
            {([
              ['transfer', s.payTransfer, s.payTransferNote],
              // The card is offered once the service can take one.
              ...(cardPayments ? [['card', s.payCard, s.payCardNote]] : []),
            ] as ['transfer' | 'card', string, string][]).map(([id, title, note]) => (
              <label key={id} className="flex items-start gap-3 rounded-lg border border-surface-tertiary bg-surface-primary p-3 cursor-pointer has-[:checked]:border-brand">
                <input type="radio" name="pay-by" className="mt-1" checked={payBy === id} onChange={() => setPayBy(id)} />
                <span>
                  <span className="block text-sm font-semibold text-text-primary">{title}</span>
                  <span className="block text-sm text-text-secondary">{note}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="text-sm text-text-secondary">{s.paymentNote}</p>
        </section>

      </div>

      {/* ── summary ── */}
      <aside className="rounded-xl border border-surface-tertiary bg-surface-primary p-6 lg:sticky lg:top-24">
        <h2 className="text-lg font-extrabold text-text-primary mb-4">{s.summary}</h2>

        <ul className="space-y-3 mb-4">
          {items.map(i => {
            const line = quote?.lines.find(l => l.sku === i.sku);
            const title = titleOf(i.sku, line?.title);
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
          <p role="alert" className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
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
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900">
            <p className="font-semibold text-sm mb-2">{s.blockedTitle}</p>
            <ul className="list-disc pl-5 space-y-1 text-sm">
              {quote.blockers.map(b => (
                <li key={b}>{blockerText[b] ?? b}</li>
              ))}
            </ul>
            <p className="text-sm mt-2">{s.blockedHelp}</p>
            <Link href={quoteHref(`${prefix}/get-a-quote/`, quote.lines.map(l => ({ title: titleOf(l.sku, l.title), quantity: l.quantity })))} className="inline-block mt-3 font-semibold text-blue-700 hover:underline">
              {s.quoteInstead} →
            </Link>
          </div>
        )}

        {quote?.payable && held && (
          <div className="mt-4 rounded-lg border border-surface-tertiary bg-surface-secondary p-4 text-sm">
            <p className="font-semibold text-text-primary mb-1">{s.waitTitle}</p>
            <p className="text-text-secondary">{s.waitBody}</p>
          </div>
        )}

        <label className="mt-5 flex items-start gap-3 text-sm text-text-secondary cursor-pointer">
          <input type="checkbox" required className="mt-1 accent-brand"
            checked={form.declared} onChange={e => set('declared', e.target.checked)} />
          <span>
            {s.declaration}{' '}
            <Link href={localePath('/terms-conditions/', locale)} target="_blank" className="text-brand hover:underline">
              {s.terms}
            </Link>
            {locale === 'zh' ? '。' : '. '}{s.noReexport}
          </span>
        </label>

        {placeError && (
          <p role="alert" className="mt-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
            {placeError}
          </p>
        )}

        <button
          type="submit"
          disabled={!canPlace}
          className="mt-5 w-full bg-brand text-white font-bold py-3 px-6 rounded-xl hover:bg-brand-dark transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {placing ? (held ? s.requesting : s.placing) : held ? s.request : s.place}
        </button>
        {missing.length > 0 && (
          <p className="text-xs text-text-secondary mt-2">
            {s.required}{locale === 'zh' ? '' : ' '}
            {s.missing}{locale === 'zh' ? '：' : ': '}
            {missing.map(field => fieldName[field] ?? field).join(locale === 'zh' ? '、' : ', ')}
            {locale === 'zh' ? '。' : '.'}
          </p>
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
