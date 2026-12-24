'use client';
import { localePath } from '@/i18n/locales';


import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import FormField from '@/components/FormField';
import { trackLead } from '@/lib/gtag';
import {
  TRAP_FIELD, checkForm, firstWrong, formText, motorsWanted, sendForm, type FieldErrors, type SendResult,
} from '@/lib/forms';
import type { Locale } from '@/i18n/dictionaries';

// User-visible copy only. The forms-service field names stay English.
const strings = {
  en: {
    errName: 'Name is required',
    errEmail: 'Valid email required',
    errMessage: 'Please write a message',
    successTitle: 'Request received!',
    successBody: "We'll calculate an approximate cost within 2 business days.",
    sendAnother: 'Send another request',
    phName: 'Name',
    phEmail: 'E-mail',
    phMessage: 'Hi! If possible, please specify: Continuous Power, RPM, Voltage, etc.',
    notice: 'MOTRES d.o.o. uses what you enter to answer you and to protect this form from abuse. Legal bases, storage periods and your rights:',
    policy: 'Privacy Policy',
    errorBefore: 'Something went wrong. Email us directly: ',
    sending: 'Sending…',
    submit: 'Send Request',
  },
  sl: {
  "errName": "Vnesite ime",
  "errEmail": "Vnesite veljaven e-poštni naslov",
  "errMessage": "Napišite sporočilo",
  "successTitle": "Zahtevek je prejet!",
  "successBody": "Okvirne stroške bomo izračunali v 2 delovnih dneh.",
  "sendAnother": "Pošljite nov zahtevek",
  "phName": "Ime",
  "phEmail": "E-pošta",
  "phMessage": "Pozdravljeni! Če je mogoče, navedite trajno moč, vrtilno hitrost (RPM), napetost itd.",
  "notice": "MOTRES d.o.o. vaše vnose uporablja za odgovor na vaše sporočilo in zaščito obrazca pred zlorabo. Pravne podlage, roki hrambe in vaše pravice:",
  "policy": "Politika zasebnosti",
  "errorBefore": "Prišlo je do napake. Pišite nam neposredno: ",
  "sending": "Pošiljanje …",
  "submit": "Pošlji zahtevek"
},
  zh: {
    errName: '请填写姓名',
    errEmail: '请输入有效的电子邮箱',
    errMessage: '请填写留言内容',
    successTitle: '申请已收到！',
    successBody: '我们将在 2 个工作日内为您估算大致成本。',
    sendAnother: '再提交一份申请',
    phName: '姓名',
    phEmail: '电子邮箱',
    phMessage: '您好！如有可能，请说明：持续功率、转速、电压等参数。',
    notice: 'MOTRES d.o.o. 使用您填写的信息回复您，并防止表单被滥用。来自中文页面的询问也会发送给我们在中国的合作伙伴，以便用中文答复。法律依据、保存期限及您的权利，请参阅：',
    policy: '隐私政策',
    errorBefore: '发生错误，请直接发送邮件至：',
    sending: '发送中…',
    submit: '提交申请',
  },
} as const;

const never = () => () => {};

const QuoteForm = ({ locale = 'en' }: { locale?: Locale }) => {
  const t = strings[locale];
  const [typed, setForm] = useState<{ name: string; email: string; message: string | null }>({ name: '', email: '', message: null });
  // From the checkout: the message begins with the motors in the cart, until
  // the visitor changes it. The file of the page does not know its address.
  const search = useSyncExternalStore(never, () => window.location.search, () => '');
  const form = { ...typed, message: typed.message ?? motorsWanted(search) };
  const [trap, setTrap] = useState(''); // honeypot — must stay empty
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<'idle' | 'sending' | SendResult>('idle');

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const found = checkForm(form);
    setErrors(found);
    const wrong = firstWrong(found);
    if (wrong) {
      e.currentTarget.querySelector<HTMLElement>(`[name="${wrong}"]`)?.focus();
      return;
    }

    setStatus('sending');
    const result = await sendForm('quote', form, trap, locale);
    if (result === 'sent') {
      setForm({ name: '', email: '', message: '' });
      setTrap('');
      trackLead('get-a-quote');
    }
    setStatus(result);
  };

  const inputClass =
    'block w-full py-4 px-4 bg-surface-secondary placeholder-text-secondary border border-surface-tertiary rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent';

  if (status === 'sent') {
    return (
      <div role="status" className="py-10 text-center">
        <div className="w-14 h-14 rounded-full bg-green-100 text-green-600 flex items-center justify-center mx-auto mb-4">
          <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h3 className="text-lg font-bold text-text-primary mb-2">{t.successTitle}</h3>
        <p className="text-text-secondary text-sm">{t.successBody}</p>
        <button type="button" onClick={() => setStatus('idle')} className="mt-5 text-sm text-brand font-semibold hover:underline">
          {t.sendAnother}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {/* Honeypot — hidden from sighted users, left blank by humans; bots
          that auto-fill every field get silently dropped server-side. */}
      <input
        type="text"
        name={TRAP_FIELD}
        value={trap}
        onChange={e => setTrap(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        style={{ position: 'absolute', width: 1, height: 1, padding: 0, margin: -1, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0 }}
      />
      <FormField field="name" placeholder={t.phName} missing={t.errName}
        value={form.name} onChange={name => setForm(f => ({ ...f, name }))}
        errors={errors} className={inputClass} locale={locale} />

      <FormField field="email" placeholder={t.phEmail} missing={t.errEmail}
        value={form.email} onChange={email => setForm(f => ({ ...f, email }))}
        errors={errors} className={inputClass} locale={locale} />

      <FormField field="message" rows={4} placeholder={t.phMessage} missing={t.errMessage}
        value={form.message} onChange={message => setForm(f => ({ ...f, message }))}
        errors={errors} className={`${inputClass} resize-none`} locale={locale} />

      <p className="text-sm text-text-secondary">
        {t.notice}{' '}
        <Link href={localePath('/privacy-policy/', locale)} className="text-brand underline">
          {t.policy}
        </Link>
      </p>

      {(status === 'failed' || status === 'offline' || status === 'too-many') && (
        <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          {status === 'failed' ? t.errorBefore : formText[locale][status]}
          <a href="mailto:sales@emotres.com" className="underline font-semibold">sales@emotres.com</a>
        </p>
      )}

      <button
        type="submit"
        disabled={status === 'sending'}
        className="w-full flex justify-center py-4 px-6 text-base font-bold rounded-xl text-white bg-brand hover:bg-brand-dark disabled:opacity-70 disabled:cursor-not-allowed transition-all duration-200"
      >
        {status === 'sending' ? t.sending : t.submit}
      </button>
    </form>
  );
};

export default QuoteForm;
