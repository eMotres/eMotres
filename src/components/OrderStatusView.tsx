'use client';
import { localePath } from '@/i18n/locales';


import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { Locale } from '@/i18n/dictionaries';
import {
  documentUrl, fetchOrder, proformaUrl, serviceName, ShopApiError, startCardPayment, type OrderView,
} from '@/lib/shopApi';
import { readPlacedOrders, rememberOrder, tokenFor } from '@/lib/orders';
import { formatEur } from '@/lib/pricing';
import { getProductBySku } from '@/lib/products';
import { productTitleSl } from '@/lib/products.sl';
import { productTitleZh } from '@/lib/products.zh';
import { vatReason } from '@/lib/vatWording';

const t = {
  en: {
    title: 'Your order',
    thanks: 'Thank you — your order is recorded.',
    next: 'We have it, and nothing has been charged. You will get a confirmation by e-mail, and payment instructions with it. Reply to that e-mail with anything you want changed.',
    nextCard: 'Nothing has been charged yet. Pay by card now, or by bank transfer using the proforma invoice below.',
    payCard: 'Pay by card',
    opening: 'Opening the payment page…',
    cardNote: 'You pay on Revolut’s secure page. We never see your card number.',
    payFailed: 'The card payment page cannot be opened right now. Nothing was charged. Try again in a minute, or pay by bank transfer.',
    checking: 'We are waiting for the bank to confirm your payment. This page updates by itself. Please do not pay twice.',
    thanksPaid: 'Thank you, your payment has arrived.',
    nextPaid: 'We have sent you a confirmation by e-mail. The tax invoice follows separately.',
    thanksHeld: 'Thank you. We have received your order request.',
    nextHeld: 'Please do not pay yet. Our sales team checks the request and e-mails you the proforma invoice, usually within two working days.',
    thanksReceived: 'Thank you. We have received your order.',
    nextReceived: 'Our confirmation with the proforma invoice comes by e-mail. Please do not pay before you have it.',
    thanksDeclined: 'We could not accept this order.',
    nextDeclined: 'Nothing is due. We have written to you by e-mail.',
    cancelAsked: 'You asked us to cancel this order on',
    cancelRequest: 'Ask us to cancel this order',
    reference: 'Order reference',
    status: 'Status',
    placed: 'Placed',
    total: 'Total',
    vat: 'of which VAT',
    lines: 'What you ordered',
    delivery: 'Delivery',
    proforma: 'Proforma invoice (printable)',
    papers: { commercial: 'Invoice', credit_note: 'Credit note', advance: 'Advance payment invoice', advance_credit: 'Credit note to the advance payment invoice' },
    withdraw: 'Click here to withdraw from the contract',
    withdrawn: 'You withdrew from this contract on',
    noticeTitle: 'We received a notice of withdrawal for this order',
    noticeTitleCompany: 'We received a message to cancel this order',
    noticeBody: 'It came without your order link, so we check with you before we stop the order. If it was you, confirm it below. If it was not you, write to sales@emotres.com.',
    noticeBodyAsked: 'It came without your order link, so we first check that it is from you and then answer it. The order stands until then. If it was not you, write to sales@emotres.com.',
    noticeReceived: 'Received on',
    thanksWithdrawn: 'This order has been withdrawn.',
    nextWithdrawn: 'The contract is at an end and nothing is owed. If you have already paid, we refund you within 14 days of your notice. If the motor is already with you, send it back within 14 days of your notice.',
    parcels: 'Parcels',
    tracking: 'Tracking number',
    track: 'Track the parcel',
    thanksShipped: 'Your order has been shipped.',
    thanksDelivered: 'Your order has been delivered.',
    parcel: {
      preparing: 'Being prepared for the courier',
      handed_over: 'With the courier',
      delivered: 'Delivered',
      exception: 'The courier reports a problem — we are looking into it',
    },
    keep: 'Keep this link — it is the only way back to this order.',
    notFound: 'We cannot find that order. Check the link, or write to sales@emotres.com with your order reference.',
    offline: 'The shop service cannot be reached right now. Your order is not lost — try this link again in a minute.',
    loading: 'Looking it up…',
    yours: 'Orders placed from this browser',
    none: 'No order to show. Open the link from your confirmation e-mail.',
    shop: 'Back to motors',
    statuses: {
      awaiting_confirmation: 'Waiting for our confirmation',
      awaiting_payment: 'Recorded — awaiting payment',
      paid: 'Paid',
      in_production: 'In production',
      shipped: 'Shipped',
      delivered: 'Delivered',
      cancelled: 'Cancelled',
      withdrawn: 'Withdrawn — the contract is at an end',
    } as Record<string, string>,
  },
  sl: {
  "title": "Vaše naročilo",
  "thanks": "Hvala — vaše naročilo je evidentirano.",
  "next": "Naročilo smo prejeli in ničesar nismo zaračunali. Po e-pošti boste prejeli potrditev in navodila za plačilo. Če želite kaj spremeniti, odgovorite na to sporočilo.",
  "nextCard": "Ničesar še nismo zaračunali. Zdaj lahko plačate s kartico ali z bančnim nakazilom po spodnjem predračunu.",
  "payCard": "Plačajte s kartico",
  "opening": "Odpiranje strani za plačilo …",
  "cardNote": "Plačilo opravite na varni strani Revolut. Številke vaše kartice nikoli ne vidimo.",
  "payFailed": "Strani za plačilo s kartico trenutno ni mogoče odpreti. Ničesar nismo zaračunali. Poskusite znova čez minuto ali plačajte z bančnim nakazilom.",
  "checking": "Čakamo, da banka potrdi vaše plačilo. Ta stran se osvežuje samodejno. Prosimo, ne plačajte dvakrat.",
  "thanksPaid": "Hvala, vaše plačilo smo prejeli.",
  "nextPaid": "Potrditev smo vam poslali po e-pošti. Račun boste prejeli ločeno.",
  "thanksHeld": "Hvala. Prejeli smo vaše povpraševanje za naročilo.",
  "nextHeld": "Prosimo, da še ne plačate. Naša prodaja povpraševanje pregleda in vam po e-pošti pošlje predračun, običajno v dveh delovnih dneh.",
  "thanksReceived": "Hvala. Vaše naročilo smo prejeli.",
  "nextReceived": "Našo potrditev s predračunom prejmete po e-pošti. Prosimo, da pred tem ne plačate.",
  "thanksDeclined": "Tega naročila nismo mogli sprejeti.",
  "nextDeclined": "Plačati vam ni treba ničesar. Pisali smo vam po e-pošti.",
  "cancelAsked": "Za preklic tega naročila ste nas prosili dne",
  "cancelRequest": "Prosite nas za preklic naročila",
  "reference": "Številka naročila",
  "status": "Stanje",
  "placed": "Oddano",
  "total": "Skupaj",
  "vat": "od tega DDV",
  "lines": "Kaj ste naročili",
  "delivery": "Dostava",
  "proforma": "Predračun (za tiskanje)",
    papers: { commercial: 'Račun', credit_note: 'Dobropis', advance: 'Račun za predplačilo', advance_credit: 'Dobropis k računu za predplačilo' },
  "withdraw": "kliknite tukaj za odstop od pogodbe",
  "withdrawn": "Od te pogodbe ste odstopili dne",
  "noticeTitle": "Prejeli smo obvestilo o odstopu od pogodbe za to naročilo",
  "noticeTitleCompany": "Prejeli smo sporočilo o preklicu tega naročila",
  "noticeBody": "Poslano je bilo brez vaše povezave do naročila, zato pred ustavitvijo naročila preverimo pri vas. Če ste ga poslali vi, ga spodaj potrdite. Če ga niste poslali vi, pišite na sales@emotres.com.",
  "noticeBodyAsked": "Poslano je bilo brez vaše povezave do naročila, zato najprej preverimo, ali ste ga poslali vi, in nato nanj odgovorimo. Do takrat naročilo velja. Če ga niste poslali vi, pišite na sales@emotres.com.",
  "noticeReceived": "Prejeto",
  "thanksWithdrawn": "Od tega naročila ste odstopili.",
  "nextWithdrawn": "Pogodba je prenehala veljati in ničesar ne dolgujete. Če ste že plačali, vam plačilo vrnemo v 14 dneh od vašega obvestila. Če ste motor že prejeli, ga vrnite v 14 dneh od svojega obvestila.",
  "parcels": "Paketi",
  "tracking": "Številka za sledenje",
  "track": "Sledite paketu",
  "thanksShipped": "Vaše naročilo je odposlano.",
  "thanksDelivered": "Vaše naročilo je dostavljeno.",
  "parcel": {
    "preparing": "Priprava za dostavljavca",
    "handed_over": "Pri dostavljavcu",
    "delivered": "Dostavljeno",
    "exception": "Dostavljavec poroča o težavi — preverjamo jo"
  },
  "keep": "Shranite to povezavo — to je edini način za ponoven dostop do tega naročila.",
  "notFound": "Tega naročila ne najdemo. Preverite povezavo ali pišite na sales@emotres.com in navedite številko naročila.",
  "offline": "Storitev trgovine trenutno ni dosegljiva. Vaše naročilo ni izgubljeno — čez minuto znova odprite to povezavo.",
  "loading": "Iskanje …",
  "yours": "Naročila, oddana v tem brskalniku",
  "none": "Ni naročila za prikaz. Odprite povezavo v potrditvenem e-poštnem sporočilu.",
  "shop": "Nazaj na motorje",
  "statuses": {
    "awaiting_confirmation": "Čaka na našo potrditev",
    "awaiting_payment": "Evidentirano — čaka na plačilo",
    "paid": "Plačano",
    "in_production": "V proizvodnji",
    "shipped": "Odposlano",
    "delivered": "Dostavljeno",
    "cancelled": "Preklicano",
    "withdrawn": "Odstop od pogodbe — pogodba je prenehala veljati"
  } as Record<string, string>
},
  zh: {
    title: '您的订单',
    thanks: '谢谢 —— 您的订单已记录。',
    next: '我们已收到订单，尚未收取任何款项。您将收到确认邮件及付款说明。如需修改，请直接回复该邮件。',
    nextCard: '尚未收取任何款项。您可以现在用银行卡付款，或按下方形式发票进行银行转账。',
    payCard: '银行卡付款',
    opening: '正在打开付款页面…',
    cardNote: '付款在 Revolut 的安全页面上完成，我们不会看到您的卡号。',
    payFailed: '暂时无法打开银行卡付款页面，未收取任何款项。请稍后再试，或使用银行转账。',
    checking: '正在等待银行确认您的付款，本页面会自动更新。请勿重复付款。',
    thanksPaid: '谢谢，我们已收到您的付款。',
    nextPaid: '确认邮件已发送给您，正式发票将另行发送。',
    thanksHeld: '谢谢，我们已收到您的订购申请。',
    nextHeld: '请暂勿付款。销售人员审核后会通过邮件向您发送形式发票，通常在两个工作日内。',
    thanksReceived: '谢谢，我们已收到您的订单。',
    nextReceived: '我们会通过邮件发送附有形式发票的订单确认。收到确认前请勿付款。',
    thanksDeclined: '我们无法接受此订单。',
    nextDeclined: '您无需支付任何款项。我们已通过邮件通知您。',
    cancelAsked: '您已于以下时间申请取消此订单：',
    cancelRequest: '申请取消此订单',
    reference: '订单编号',
    status: '状态',
    placed: '下单时间',
    total: '合计',
    vat: '其中增值税',
    lines: '订单内容',
    delivery: '运费',
    proforma: '形式发票（可打印）',
    papers: { commercial: '发票', credit_note: '贷项通知单', advance: '预付款发票', advance_credit: '预付款发票贷项通知单' },
    withdraw: '点击此处撤销合同',
    withdrawn: '您已于以下时间撤销本合同：',
    noticeTitle: '我们收到了本订单的撤约通知',
    noticeTitleCompany: '我们收到了取消本订单的通知',
    noticeBody: '该通知并非通过您的订单链接发送，因此在终止订单之前我们会与您核实。若是您本人发送，请在下方确认。若非您本人发送，请写信至 sales@emotres.com。',
    noticeBodyAsked: '该消息并非通过您的订单链接发送，因此我们会先核实是否由您本人发送，然后予以答复。在此之前，订单继续有效。若非您本人发送，请写信至 sales@emotres.com。',
    noticeReceived: '收到时间',
    thanksWithdrawn: '本订单已撤销。',
    nextWithdrawn: '合同已终止，您无需支付任何款项。若您已付款，我们将在收到您通知后 14 天内退款。若电机已在您处，请在通知后 14 天内寄回。',
    parcels: '包裹',
    tracking: '运单号',
    track: '查询包裹',
    thanksShipped: '您的订单已发货。',
    thanksDelivered: '您的订单已送达。',
    parcel: {
      preparing: '正在准备交付快递',
      handed_over: '已交付快递公司',
      delivered: '已送达',
      exception: '快递公司报告异常 —— 我们正在处理',
    },
    keep: '请保存此链接 —— 这是再次打开该订单的唯一方式。',
    notFound: '找不到该订单。请检查链接，或将订单编号发送至 sales@emotres.com。',
    offline: '暂时无法连接商店服务。您的订单没有丢失，请稍后重新打开此链接。',
    loading: '正在查询…',
    yours: '此浏览器提交过的订单',
    none: '暂无可显示的订单。请打开确认邮件中的链接。',
    shop: '返回电机列表',
    statuses: {
      awaiting_confirmation: '等待我们确认',
      awaiting_payment: '已记录 —— 等待付款',
      paid: '已付款',
      in_production: '生产中',
      shipped: '已发货',
      delivered: '已送达',
      cancelled: '已取消',
      withdrawn: '已撤约 —— 合同已终止',
    } as Record<string, string>,
  },
} as const;

export default function OrderStatusView({ locale = 'en' }: { locale?: Locale }) {
  const s = t[locale];
  const prefix = localePath('', locale);
  const params = useSearchParams();
  const reference = params.get('ref') || '';
  const tokenParam = params.get('token') || '';
  const backFromCard = params.get('from') === 'card';

  const [order, setOrder] = useState<OrderView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState(false);
  const [mine, setMine] = useState<{ reference: string }[]>([]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- what this browser kept is known only here
    setMine(readPlacedOrders().map(o => ({ reference: o.reference })));
  }, []);

  useEffect(() => {
    if (!reference) return;
    // The token in the link wins; if the link has none, this browser may still
    // remember it from when the order was placed.
    const token = tokenParam || tokenFor(reference) || '';
    if (!token) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setError(s.notFound);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetchOrder(reference, token)
      .then(o => !cancelled && (setOrder(o), setError(null)))
      .catch((err: unknown) => {
        if (cancelled) return;
        setOrder(null);
        setError(err instanceof ShopApiError && err.status === 404 ? s.notFound : s.offline);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [reference, tokenParam, s.notFound, s.offline]);

  // Coming back from the payment page proves nothing by itself; only the
  // service, which asks Revolut, can say "paid". Keep asking for two minutes.
  const payState = order?.payment.state ?? null;
  const confirming =
    order?.status === 'awaiting_payment' &&
    (payState === 'processing' || payState === 'authorised' ||
      (backFromCard && payState === 'pending'));
  useEffect(() => {
    if (!confirming) return;
    const token = tokenParam || tokenFor(reference) || '';
    let tries = 0;
    const timer = setInterval(() => {
      if (++tries >= 30) clearInterval(timer);
      fetchOrder(reference, token).then(setOrder).catch(() => {});
    }, 4000);
    return () => clearInterval(timer);
  }, [confirming, reference, tokenParam]);

  async function payByCard() {
    const token = tokenParam || tokenFor(reference) || '';
    setPaying(true);
    setPayError(false);
    try {
      // The way back carries no token, so this browser has to remember it.
      rememberOrder(reference, token);
      window.location.assign(await startCardPayment(reference, token));
    } catch {
      setPayError(true);
      setPaying(false);
      // Perhaps it was paid in another tab: show what is true now.
      fetchOrder(reference, token).then(setOrder).catch(() => {});
    }
  }

  // The browser's Back button can restore this page with the button still busy.
  useEffect(() => {
    const wake = (e: PageTransitionEvent) => e.persisted && setPaying(false);
    window.addEventListener('pageshow', wake);
    return () => window.removeEventListener('pageshow', wake);
  }, []);

  if (loading) return <p className="text-text-secondary">{s.loading}</p>;

  if (!reference) {
    return (
      <div>
        <p className="text-text-secondary mb-6">{s.none}</p>
        {mine.length > 0 && (
          <>
            <h2 className="font-extrabold text-text-primary mb-2">{s.yours}</h2>
            <ul className="space-y-1 mb-6">
              {mine.map(o => (
                <li key={o.reference}>
                  <Link
                    href={`${prefix}/order/?ref=${encodeURIComponent(o.reference)}`}
                    className="text-brand font-semibold hover:underline"
                  >
                    {o.reference}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
        <Link href={`${prefix}/shop/`} className="text-brand font-semibold hover:underline">
          {s.shop} →
        </Link>
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 text-amber-900 p-5">
        <p>{error}</p>
      </div>
    );
  }

  if (!order) return null;

  const onItsWay = order.status === 'shipped' || order.status === 'delivered';
  const paid = order.payment.paidAt !== null;
  const held = order.status === 'awaiting_confirmation';
  const declined = order.status === 'cancelled';
  // Ordered, but our confirmation has not been mailed yet: nothing to pay.
  const received = order.status === 'awaiting_payment' && order.customer?.customerType === 'business' && !order.confirmedAt;
  const company = order.customer?.customerType === 'business';
  // A company's request to cancel does not end the contract by itself.
  // Nor does anything sent without the order link, until the buyer has confirmed it.
  const notice = order.withdrawal !== null && !order.withdrawal.byOrderLink && order.status !== 'withdrawn' && !declined;
  const ended = (order.withdrawal !== null && order.withdrawal.statutory && !notice) || declined;

  return (
    <div className="space-y-6">
      {notice && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 text-amber-900 p-5">
          <p className="font-bold">{company ? s.noticeTitleCompany : s.noticeTitle}</p>
          <p className="text-sm mt-1">{company && order.confirmedAt ? s.noticeBodyAsked : s.noticeBody}</p>
          <p className="text-sm mt-1">
            {s.noticeReceived}: {order.withdrawal!.submittedAt.replace('T', ' ').slice(0, 19)} UTC
          </p>
        </div>
      )}
      {/* A withdrawn order must not keep thanking the customer and pointing
          them at payment instructions: the contract is over. */}
      <div
        className={
          ended
            ? 'rounded-xl border border-surface-tertiary bg-surface-secondary p-5'
            : 'rounded-xl border border-green-200 bg-green-50 text-green-900 p-5'
        }
      >
        <p className={ended ? 'font-bold text-text-primary' : 'font-bold'}>
          {declined
            ? s.thanksDeclined
            : ended
            ? s.thanksWithdrawn
            : held
            ? s.thanksHeld
            : received
            ? s.thanksReceived
            : order.status === 'delivered'
              ? s.thanksDelivered
              : onItsWay
                ? s.thanksShipped
                : paid
                  ? s.thanksPaid
                  : s.thanks}
        </p>
        {/* Once the parcel has left, "nothing has been charged" is no longer true. */}
        {(ended || !onItsWay) && (
          <p className={ended ? 'text-sm text-text-secondary mt-1' : 'text-sm mt-1'}>
            {declined
              ? s.nextDeclined
              : ended
              ? s.nextWithdrawn
              : held
              ? s.nextHeld
              : received
              ? s.nextReceived
              : paid
                ? s.nextPaid
                : confirming
                  ? s.checking
                  : order.payment.canPayByCard
                    ? s.nextCard
                    : s.next}
          </p>
        )}
        {order.payment.canPayByCard && !confirming && (
          <div className="mt-4">
            <button
              type="button"
              onClick={payByCard}
              disabled={paying}
              className="bg-brand text-white font-bold py-3 px-8 rounded-xl hover:bg-brand-dark transition-colors disabled:opacity-60"
            >
              {paying ? s.opening : `${s.payCard} — ${locale === 'sl' ? formatEur(order.grossCents, locale) : order.grossDisplay}`}
            </button>
            <p className="text-xs mt-2">{s.cardNote}</p>
            {payError && <p role="alert" className="text-sm text-red-700 mt-2">{s.payFailed}</p>}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-surface-tertiary bg-surface-primary p-6">
        <dl className="grid sm:grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-text-secondary">{s.reference}</dt>
            <dd className="font-bold text-text-primary text-lg">{order.reference}</dd>
          </div>
          <div>
            <dt className="text-text-secondary">{s.status}</dt>
            <dd className="font-semibold text-text-primary">
              {(received ? s.statuses.awaiting_confirmation : s.statuses[order.status]) ?? order.status}
            </dd>
          </div>
          <div>
            <dt className="text-text-secondary">{s.placed}</dt>
            <dd className="text-text-primary">{new Date(order.createdAt).toLocaleString(locale === 'sl' ? 'sl-SI' : undefined)}</dd>
          </div>
          <div>
            <dt className="text-text-secondary">{s.total}</dt>
            <dd className="font-bold text-text-primary text-lg">{locale === 'sl' ? formatEur(order.grossCents, locale) : order.grossDisplay}</dd>
            <dd className="text-xs text-text-secondary">
              {s.vat}: {formatEur(order.vatCents, locale)}
            </dd>
          </div>
        </dl>

        <h2 className="font-extrabold text-text-primary mt-6 mb-2">{s.lines}</h2>
        <ul className="divide-y divide-surface-tertiary">
          {order.lines.map(l => {
            const product = getProductBySku(l.sku);
            const title =
              locale === 'zh' && product ? productTitleZh(product.slug, product.title) : locale === 'sl' && product ? productTitleSl(product.slug, product.title) : l.title;
            return (
            <li key={l.sku} className="flex justify-between py-2 text-sm">
              <span className="text-text-secondary">
                {title} × {l.quantity}
              </span>
              <span className="text-text-primary font-semibold">{formatEur(l.gross_cents, locale)}</span>
            </li>
            );
          })}
          {/* Carriage is part of what was charged, so it is shown next to the
              goods rather than left to be inferred from the total. */}
          {order.shipping.grossCents > 0 && (
            <li className="flex justify-between py-2 text-sm">
              <span className="text-text-secondary">
                {s.delivery}
                {order.shipping.service ? ` (${serviceName(order.shipping.service, locale)})` : ''}
              </span>
              <span className="text-text-primary font-semibold">
                {formatEur(order.shipping.grossCents, locale)}
              </span>
            </li>
          )}
        </ul>

        {(order.shipments ?? []).length > 0 && (
          <>
            <h2 className="font-extrabold text-text-primary mt-6 mb-2">{s.parcels}</h2>
            <ul className="divide-y divide-surface-tertiary">
              {order.shipments.map((p, i) => (
                <li key={p.trackingNo ?? i} className="py-2 text-sm">
                  <p className="font-semibold text-text-primary">
                    {p.carrier ? `${p.carrier} — ` : ''}
                    {s.parcel[p.status]}
                  </p>
                  {p.trackingNo && (
                    <p className="text-text-secondary">
                      {s.tracking}: {p.trackingNo}
                    </p>
                  )}
                  {p.trackingUrl && (
                    <a href={p.trackingUrl} target="_blank" rel="noopener noreferrer"
                      className="text-brand font-semibold hover:underline">
                      {s.track} →
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}

        <p className="text-xs text-text-secondary mt-4">
          {vatReason(order.vatTreatment.kind, order.destinationCountry, locale, order.vatTreatment.reason)}
        </p>
        <p className="text-xs text-text-secondary mt-2">{s.keep}</p>

        {/* The document the buyer's accounting asks for. It opens in its own
            tab because it is meant to be printed, not browsed. */}
        {/* ZVPot-1 art. 138.a(1): reachable from the contract itself, for the
            whole withdrawal period. Shown plainly, not buried in a menu. */}
        {order.withdrawal && !notice ? (
          <p className="mt-4 text-sm text-text-secondary">
            {order.withdrawal.statutory ? s.withdrawn : s.cancelAsked}{' '}
            <strong>{order.withdrawal.submittedAt.replace('T', ' ').slice(0, 19)} UTC</strong>
          </p>
        ) : declined ? null : (
          <p className="mt-4">
            {company ? (
              <a
                href={`mailto:sales@emotres.com?subject=${encodeURIComponent(`${s.cancelRequest}: ${order.reference}`)}`}
                className="text-sm text-brand hover:underline"
              >
                {s.cancelRequest} →
              </a>
            ) : (
            <a
              href={`${localePath('', locale)}/withdraw/?ref=${encodeURIComponent(
                order.reference,
              )}&token=${encodeURIComponent(tokenParam || tokenFor(order.reference) || '')}`}
              className="text-sm text-brand hover:underline"
            >
              {s.withdraw} →
            </a>
            )}
          </p>
        )}

        {!held && !declined && !received && <a
          href={proformaUrl(order.reference, tokenParam || tokenFor(order.reference) || '', locale)}
          target="_blank"
          rel="noopener"
          className="inline-block mt-4 font-semibold text-brand hover:underline"
        >
          {s.proforma} →
        </a>}
        {(order.documents ?? []).map(d => d.kind !== 'proforma' && (
          <a
            key={d.id}
            href={documentUrl(order.reference, tokenParam || tokenFor(order.reference) || '', d.id)}
            target="_blank"
            rel="noopener"
            className="block mt-2 font-semibold text-brand hover:underline"
          >
            {s.papers[d.kind]} {d.number} →
          </a>
        ))}
      </div>

      <Link href={`${prefix}/shop/`} className="inline-block text-brand font-semibold hover:underline">
        {s.shop} →
      </Link>
    </div>
  );
}
