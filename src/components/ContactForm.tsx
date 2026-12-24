'use client';
import { localePath } from '@/i18n/locales';


import React, { useState } from 'react';
import Link from 'next/link';
import FormField from '@/components/FormField';
import { trackLead } from '@/lib/gtag';
import {
  TRAP_FIELD, checkForm, firstWrong, formText, sendForm, type FieldErrors, type SendResult,
} from '@/lib/forms';
import type { Locale } from '@/i18n/dictionaries';

// User-visible copy. Backend-facing values (forms-service field names)
// stay English on purpose.
const strings = {
  en: {
    errName: 'Name is required',
    errEmail: 'Valid email required',
    errMessage: 'Message is required',
    successTitle: 'Message sent!',
    successBody: "We'll get back to you within 1–2 business days.",
    sendAnother: 'Send another message',
    phName: 'Name *',
    phEmail: 'E-mail *',
    phSubject: 'Subject',
    phMessage: 'Write your message *',
    notice: 'MOTRES d.o.o. uses what you enter to answer you and to protect this form from abuse. Legal bases, storage periods and your rights:',
    policy: 'Privacy Policy',
    errorBefore: 'Something went wrong. Please try again or email us directly at ',
    errorAfter: '.',
    sending: 'Sending…',
    submit: 'Send Message',
  },
  sl: {
  "errName": "Vnesite ime",
  "errEmail": "Vnesite veljaven e-poštni naslov",
  "errMessage": "Vnesite sporočilo",
  "successTitle": "Sporočilo je poslano!",
  "successBody": "Odgovorili vam bomo v 1–2 delovnih dneh.",
  "sendAnother": "Pošljite novo sporočilo",
  "phName": "Ime *",
  "phEmail": "E-pošta *",
  "phSubject": "Zadeva",
  "phMessage": "Napišite sporočilo *",
  "notice": "MOTRES d.o.o. vaše vnose uporablja za odgovor na vaše sporočilo in zaščito obrazca pred zlorabo. Pravne podlage, roki hrambe in vaše pravice:",
  "policy": "Politika zasebnosti",
  "errorBefore": "Prišlo je do napake. Poskusite znova ali nam pišite neposredno na ",
  "errorAfter": ".",
  "sending": "Pošiljanje …",
  "submit": "Pošlji sporočilo"
},
  zh: {
    errName: '请填写姓名',
    errEmail: '请输入有效的电子邮箱',
    errMessage: '请填写留言内容',
    successTitle: '消息已发送！',
    successBody: '我们将在 1–2 个工作日内回复您。',
    sendAnother: '再发送一条消息',
    phName: '姓名 *',
    phEmail: '电子邮箱 *',
    phSubject: '主题',
    phMessage: '请填写您的留言 *',
    notice: 'MOTRES d.o.o. 使用您填写的信息回复您，并防止表单被滥用。来自中文页面的询问也会发送给我们在中国的合作伙伴，以便用中文答复。法律依据、保存期限及您的权利，请参阅：',
    policy: '隐私政策',
    errorBefore: '发生错误，请重试，或直接发送邮件至 ',
    errorAfter: '。',
    sending: '发送中…',
    submit: '发送消息',
  },
} as const;

const ContactForm = ({ locale = 'en' }: { locale?: Locale }) => {
  const t = strings[locale];
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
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
    const result = await sendForm('contact', form, trap, locale);
    if (result === 'sent') {
      setForm({ name: '', email: '', subject: '', message: '' });
      setTrap('');
      trackLead('contact');
    }
    setStatus(result);
  };

  const inputClass =
    'block w-full py-3 px-4 bg-surface-secondary border border-border rounded-xl text-text-primary placeholder-text-secondary focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent transition-colors';

  if (status === 'sent') {
    return (
      <div role="status" className="py-12 text-center">
        <div className="w-14 h-14 rounded-full bg-green-100 text-green-600 flex items-center justify-center mx-auto mb-4">
          <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h3 className="text-lg font-bold text-text-primary mb-2">{t.successTitle}</h3>
        <p className="text-text-secondary text-sm">{t.successBody}</p>
        <button type="button" onClick={() => setStatus('idle')} className="mt-6 text-sm text-brand font-semibold hover:underline">
          {t.sendAnother}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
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
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <FormField field="name" placeholder={t.phName} missing={t.errName}
          value={form.name} onChange={name => setForm(f => ({ ...f, name }))}
          errors={errors} className={inputClass} locale={locale} />
        <FormField field="email" placeholder={t.phEmail} missing={t.errEmail}
          value={form.email} onChange={email => setForm(f => ({ ...f, email }))}
          errors={errors} className={inputClass} locale={locale} />
      </div>

      <FormField field="subject" placeholder={t.phSubject}
        value={form.subject} onChange={subject => setForm(f => ({ ...f, subject }))}
        errors={errors} className={inputClass} locale={locale} />

      <FormField field="message" rows={5} placeholder={t.phMessage} missing={t.errMessage}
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
          <a href="mailto:sales@emotres.com" className="underline">sales@emotres.com</a>
          {t.errorAfter}
        </p>
      )}

      <button
        type="submit"
        disabled={status === 'sending'}
        className="w-full py-3.5 px-6 bg-brand text-white font-bold rounded-xl hover:bg-brand-dark disabled:opacity-70 disabled:cursor-not-allowed transition-colors"
      >
        {status === 'sending' ? t.sending : t.submit}
      </button>
    </form>
  );
};

export default ContactForm;
