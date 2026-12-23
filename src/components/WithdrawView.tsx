'use client';
import { localePath } from '@/i18n/locales';


/**
 * The withdrawal function required by ZVPot-1 art. 138.a for contracts
 * concluded through an online interface.
 *
 * The law is unusually specific about this screen, so the shape of it is not
 * a design choice:
 *
 *   138.a(1) the way in is labelled "click here to withdraw from the
 *            contract", is available throughout the whole withdrawal period,
 *            and sits somewhere visible and easy to reach (the footer, every
 *            page, plus the order page itself)
 *   138.a(2) the consumer gives or confirms their name, which contract they
 *            mean, and where to send the acknowledgement
 *   138.a(3) a second, separate step labelled "confirm withdrawal"
 *   138.a(4) we then send, without undue delay and on a durable medium, a
 *            receipt repeating the content and the date and time
 *
 * Nothing here talks the customer out of it, asks why, or offers a discount
 * instead: art. 138 lets them withdraw with no reason at all, and dark
 * patterns around this function are what the inspectorate looks for.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { Locale } from '@/i18n/dictionaries';
import { submitWithdrawal, ShopApiError, type WithdrawalReceipt } from '@/lib/shopApi';
import { withdrawalStatement } from '@/lib/shopText';
import { tokenFor } from '@/lib/orders';

const t = {
  en: {
    reference: 'Order reference',
    referenceHint: 'On your order confirmation, like EM-261221-6A68AA.',
    name: 'Your name',
    email: 'Your e-mail',
    emailHint: 'The address the order was placed with. We send the acknowledgement here.',
    note: 'Anything you want to add (optional)',
    notePlaceholder: 'Not required. You do not have to give a reason.',
    submit: 'Withdraw from the contract',
    reviewTitle: 'Check this, then confirm',
    reviewLead: 'This is what we will record as your notice of withdrawal. Nothing is sent until you confirm.',
    confirm: 'Confirm withdrawal',
    back: 'Change something',
    sending: 'Sending…',
    doneTitle: 'Your withdrawal is recorded',
    doneLead: 'We received it at the time below. We are sending the same confirmation to your e-mail; keep it, it is your proof that you were in time.',
    received: 'Received',
    submitted: 'What you submitted',
    nextTitle: 'What happens next',
    nextConsumer: 'If the motor has not shipped yet, we stop it. If it has, send it back within 14 days of today — you pay the return carriage. We refund you within 14 days of today, by the way you paid, and we may wait until the motor is back or you show us it was sent. Delivery is refunded at our standard rate; if you chose a faster service, the difference is not refunded.',
    businessTitle: 'One thing to know',
    businessBody: 'This order was placed as a business. The 14-day right of withdrawal is a consumer right, so it does not apply here. We have recorded your request to cancel and will answer you personally — in practice we stop anything that has not shipped.',
    errorTitle: 'We could not record that',
    offline: 'The shop cannot be reached right now. Your right is not affected — send the same thing to sales@emotres.com and the date of your e-mail counts.',
    policy: 'Full returns and withdrawal policy',
  },
  sl: {
  "reference": "Številka naročila",
  "referenceHint": "Na potrditvi naročila, na primer EM-261221-6A68AA.",
  "name": "Vaše ime",
  "email": "Vaša e-pošta",
  "emailHint": "Naslov, s katerim ste oddali naročilo. Nanj pošljemo potrdilo o prejemu.",
  "note": "Želite še kaj dodati (neobvezno)",
  "notePlaceholder": "Ni obvezno. Razloga vam ni treba navesti.",
  "submit": "kliknite tukaj za odstop od pogodbe",
  "reviewTitle": "Preverite in nato potrdite",
  "reviewLead": "To bomo evidentirali kot vaše obvestilo o odstopu od pogodbe. Dokler ne potrdite, ne pošljemo ničesar.",
  "confirm": "potrdi odstop od pogodbe",
  "back": "Spremeni podatke",
  "sending": "Pošiljanje …",
  "doneTitle": "Vaš odstop od pogodbe je evidentiran",
  "doneLead": "Prejeli smo ga ob spodaj navedenem času. Enako potrdilo pošiljamo na vaš e-poštni naslov; shranite ga kot dokazilo o pravočasnem odstopu.",
  "received": "Prejeto",
  "submitted": "Kaj ste oddali",
  "nextTitle": "Kaj sledi",
  "nextConsumer": "Če motor še ni odposlan, ustavimo odpremo. Če je že odposlan, ga vrnite v 14 dneh od danes — stroške vračila krijete vi. Plačilo vam vrnemo v 14 dneh od danes z enakim plačilnim sredstvom, pri čemer lahko vračilo zadržimo do prejema motorja ali dokazila, da ste ga poslali nazaj. Stroške dostave povrnemo po naši standardni tarifi; če ste izbrali hitrejšo dostavo, razlike ne povrnemo.",
  "businessTitle": "Kaj morate vedeti",
  "businessBody": "To naročilo ste oddali kot podjetje. Pravica do odstopa v 14 dneh je pravica potrošnika, zato tukaj ne velja. Vašo zahtevo za preklic smo evidentirali in vam bomo odgovorili osebno — v praksi ustavimo vse, kar še ni odposlano.",
  "errorTitle": "Tega nismo mogli evidentirati",
  "offline": "Trgovina trenutno ni dosegljiva. To ne vpliva na vašo pravico — enako izjavo pošljite na sales@emotres.com; upošteva se datum vašega e-poštnega sporočila.",
  "policy": "Celotna pravila o vračilu in odstopu od pogodbe"
},
  zh: {
    reference: '订单编号',
    referenceHint: '见您的订单确认，形如 EM-261221-6A68AA。',
    name: '您的姓名',
    email: '您的电子邮箱',
    emailHint: '下单时使用的邮箱。确认函将发送至此。',
    note: '补充说明（可选）',
    notePlaceholder: '非必填。您无需说明理由。',
    submit: '撤销合同',
    reviewTitle: '请核对后确认',
    reviewLead: '以下是我们将记录的撤约通知内容。在您确认之前不会发送。',
    confirm: '确认撤约',
    back: '返回修改',
    sending: '发送中…',
    doneTitle: '您的撤约已记录',
    doneLead: '我们已在下列时间收到。同样的确认函正在发送至您的邮箱；请保留，它是您在期限内撤约的凭证。',
    received: '收到时间',
    submitted: '您提交的内容',
    nextTitle: '后续流程',
    nextConsumer: '若电机尚未发货，我们将终止发货。若已发货，请自今日起 14 天内寄回 —— 退货运费由您承担。我们将自今日起 14 天内按您原付款方式退款，并可能等待电机寄回或您提供寄出凭证后再退。运费按标准运费退还；若您选择了更快的服务，差额不予退还。',
    businessTitle: '需要说明',
    businessBody: '此订单以企业身份下达。14 天撤约权属于消费者权利，此处不适用。我们已记录您的取消请求并会专人回复 —— 实际操作中，尚未发货的订单我们都会终止。',
    errorTitle: '无法记录',
    offline: '暂时无法连接商店。这不影响您的权利 —— 将同样的内容发送至 sales@emotres.com，以您邮件的日期为准。',
    policy: '完整的退货与撤约政策',
  },
} as const;

type Step = 'form' | 'review' | 'done';

const field =
  'w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-text-primary ' +
  'focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand';

export default function WithdrawView({ locale = 'en' }: { locale?: Locale }) {
  const s = t[locale];
  const params = useSearchParams();
  const policyHref = localePath('/delivery-returns/', locale);

  const [reference, setReference] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [step, setStep] = useState<Step>('form');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<WithdrawalReceipt | null>(null);

  // Arriving from the order page: the reference is already known, and so is
  // the token, which saves the customer proving who they are twice.
  const tokenParam = params.get('token') || '';
  useEffect(() => {
    const ref = params.get('ref');
    if (ref) setReference(ref);
  }, [params]);

  const token = tokenParam || tokenFor(reference) || undefined;
  const ready = reference.trim().length > 3 && name.trim() !== '' && email.includes('@');

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      setReceipt(
        await submitWithdrawal({
          reference: reference.trim(),
          token,
          name: name.trim(),
          email: email.trim(),
          note: note.trim() || undefined,
          confirm: true,
        }),
      );
      setStep('done');
    } catch (err) {
      const e = err as ShopApiError;
      const errors: Record<string, string> = {
        'an order reference is required': 'Vnesite številko naročila.',
        'a name is required': 'Vnesite ime.',
        'a valid email is required': 'Vnesite veljaven e-poštni naslov.',
        'the withdrawal has to be confirmed': 'Odstop od pogodbe morate potrditi.',
        'we could not match this to the order — use the link in your order confirmation, or write to sales@emotres.com': 'Podatkov nismo mogli povezati z naročilom — uporabite povezavo v potrditvi naročila ali pišite na sales@emotres.com',
        'we have already recorded a withdrawal of this order several times — use the link in your order confirmation, or write to sales@emotres.com': 'Odstop od tega naročila smo že večkrat evidentirali — uporabite povezavo v potrditvi naročila ali pišite na sales@emotres.com',
      };
      setError(e.status === 0 ? s.offline : locale === 'sl' ? (errors[e.message] ?? s.offline) : e.message);
      setStep('form');
    } finally {
      setBusy(false);
    }
  }

  if (step === 'done' && receipt) {
    const when = receipt.submittedAt.replace('T', ' ').slice(0, 19) + ' UTC';
    return (
      <div className="space-y-6">
        <div className="rounded-lg border border-green-300 bg-green-50 p-5">
          <h2 className="font-bold text-text-primary">{s.doneTitle}</h2>
          <p className="text-sm text-text-secondary mt-2">{s.doneLead}</p>
        </div>

        <dl className="text-sm">
          <dt className="font-semibold text-text-primary">{s.reference}</dt>
          <dd className="text-text-secondary mb-3">{receipt.reference}</dd>
          <dt className="font-semibold text-text-primary">{s.received}</dt>
          <dd className="text-text-secondary mb-3">{when}</dd>
          <dt className="font-semibold text-text-primary">{s.submitted}</dt>
          <dd className="text-text-secondary bg-surface-secondary border-l-4 border-gray-300 p-3 mt-1">
            {withdrawalStatement(receipt.statement, locale)}
          </dd>
        </dl>

        <div className="rounded-lg border border-gray-200 p-5">
          <h3 className="font-semibold text-text-primary mb-2">
            {receipt.statutory ? s.nextTitle : s.businessTitle}
          </h3>
          <p className="text-sm text-text-secondary">
            {receipt.statutory ? s.nextConsumer : s.businessBody}
          </p>
        </div>

        <Link href={policyHref} className="text-sm text-brand hover:underline">
          {s.policy} →
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-4">
          <p className="font-semibold text-text-primary text-sm">{s.errorTitle}</p>
          <p className="text-sm text-text-secondary mt-1">{error}</p>
        </div>
      )}

      {step === 'form' && (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-text-primary mb-1">
              {s.reference}
            </label>
            <input
              className={field}
              value={reference}
              onChange={e => setReference(e.target.value)}
              autoComplete="off"
            />
            <p className="text-xs text-text-secondary mt-1">{s.referenceHint}</p>
          </div>
          <div>
            <label className="block text-sm font-semibold text-text-primary mb-1">
              {s.name}
            </label>
            <input className={field} value={name} onChange={e => setName(e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-semibold text-text-primary mb-1">
              {s.email}
            </label>
            <input
              className={field}
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
            />
            <p className="text-xs text-text-secondary mt-1">{s.emailHint}</p>
          </div>
          <div>
            <label className="block text-sm font-semibold text-text-primary mb-1">
              {s.note}
            </label>
            <textarea
              className={field}
              rows={3}
              value={note}
              placeholder={s.notePlaceholder}
              onChange={e => setNote(e.target.value)}
            />
          </div>
          <button
            type="button"
            disabled={!ready}
            onClick={() => setStep('review')}
            className="rounded-md bg-brand px-5 py-2.5 font-semibold text-white disabled:opacity-40"
          >
            {s.submit}
          </button>
        </div>
      )}

      {step === 'review' && (
        <div className="rounded-lg border border-gray-300 p-5 space-y-4">
          <h2 className="font-bold text-text-primary">{s.reviewTitle}</h2>
          <p className="text-sm text-text-secondary">{s.reviewLead}</p>
          <dl className="text-sm space-y-2">
            <div>
              <dt className="font-semibold text-text-primary">{s.reference}</dt>
              <dd className="text-text-secondary">{reference}</dd>
            </div>
            <div>
              <dt className="font-semibold text-text-primary">{s.name}</dt>
              <dd className="text-text-secondary">{name}</dd>
            </div>
            <div>
              <dt className="font-semibold text-text-primary">{s.email}</dt>
              <dd className="text-text-secondary">{email}</dd>
            </div>
            {note.trim() && (
              <div>
                <dt className="font-semibold text-text-primary">{s.note}</dt>
                <dd className="text-text-secondary">{note}</dd>
              </div>
            )}
          </dl>
          <div className="flex gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={confirm}
              className="rounded-md bg-brand px-5 py-2.5 font-semibold text-white disabled:opacity-40"
            >
              {busy ? s.sending : s.confirm}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setStep('form')}
              className="rounded-md border border-gray-300 px-5 py-2.5 font-semibold text-text-primary"
            >
              {s.back}
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
