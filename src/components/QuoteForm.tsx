'use client';
import { localePath } from '@/i18n/locales';


import { useEffect, useState } from 'react';
import Link from 'next/link';
import { trackLead } from '@/lib/gtag';
import { FORMS_ENDPOINT } from '@/lib/forms';
import { products } from '@/lib/products';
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
    proformaTitle: (sku: string) => `Proforma invoice for ${sku}`,
    proformaBody: 'Fill in the lines below. We check stock, VAT and delivery and e-mail you the proforma invoice with our bank details. You pay by bank transfer; the tax invoice follows after payment.',
    proformaMessage: (sku: string) => `Please send a proforma invoice.\n\nMotor: ${sku}\nQuantity: \nCompany: \nVAT ID or registration number: \nDelivery address and country: \nPhone: \nWhat the motor is for: `,
    proformaSuccess: 'We will answer by e-mail within 2 business days. Please do not pay before you have our proforma invoice.',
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
  "submit": "Pošlji zahtevek",
    proformaTitle: (sku: string) => `Predračun za ${sku}`,
    proformaBody: 'Izpolnite spodnje vrstice. Preverili bomo zalogo, DDV in dostavo ter vam po e-pošti poslali predračun z našimi bančnimi podatki. Plačate z bančnim nakazilom, račun izdamo po plačilu.',
    proformaMessage: (sku: string) => `Prosimo za predračun.\n\nMotor: ${sku}\nKoličina: \nPodjetje: \nID za DDV ali matična številka: \nNaslov in država dostave: \nTelefon: \nNamen uporabe motorja: `,
    proformaSuccess: 'Odgovorili bomo po e-pošti v 2 delovnih dneh. Prosimo, ne plačujte, dokler ne prejmete našega predračuna.',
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
    proformaTitle: (sku: string) => `${sku} 形式发票`,
    proformaBody: '请填写以下各项。我们核实库存、税费和运费后，会将附有银行账户信息的形式发票发送至您的邮箱。您通过银行转账付款，付款后我们开具正式发票。',
    proformaMessage: (sku: string) => `请提供形式发票。\n\n电机型号：${sku}\n数量：\n公司名称：\n税号或注册号：\n收货地址及国家：\n电话：\n电机用途：`,
    proformaSuccess: '我们将在 2 个工作日内通过邮件回复。收到我方形式发票之前，请勿付款。',
  },
} as const;

/** `children` is the page's own heading; a proforma request has another one. */
const QuoteForm = ({ locale = 'en', children }: { locale?: Locale; children?: React.ReactNode }) => {
  const t = strings[locale];
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [company, setCompany] = useState(''); // honeypot — must stay empty
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');

  // "?proforma=<SKU>" comes from the button on a motor we sell. Read in the
  // browser (static export), and only a SKU of ours is ever printed.
  const [proformaSku, setProformaSku] = useState<string | null>(null);
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get('proforma');
    const sku = products.find(p => p.priceNetEur !== undefined && p.sku === asked)?.sku;
    if (!sku) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProformaSku(sku);
    setForm(f => (f.message ? f : { ...f, message: strings[locale].proformaMessage(sku) }));
  }, [locale]);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = t.errName;
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = t.errEmail;
    if (!form.message.trim()) e.message = t.errMessage;
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setStatus('sending');

    try {
      const res = await fetch(FORMS_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          form: 'quote',
          name: form.name,
          email: form.email,
          message: form.message,
          locale,
          company,
        }),
      });

      if (res.ok) {
        setStatus('success');
        setForm({ name: '', email: '', message: '' });
        setCompany('');
        trackLead('get-a-quote');
      } else {
        setStatus('error');
      }
    } catch {
      setStatus('error');
    }
  };

  const inputClass =
    'block w-full py-4 px-4 bg-surface-secondary placeholder-text-secondary border border-surface-tertiary rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent';

  const heading = proformaSku ? (
    <>
      <h1 className="text-4xl font-extrabold text-center mb-4">{t.proformaTitle(proformaSku)}</h1>
      <p className="text-center text-lg text-gray-600 mb-12">{t.proformaBody}</p>
    </>
  ) : (
    children
  );

  if (status === 'success') {
    return (
      <>
      {heading}
      <div className="py-10 text-center">
        <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
          <svg className="w-7 h-7 text-green-600" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h3 className="text-lg font-bold text-text-primary mb-2">{t.successTitle}</h3>
        <p className="text-text-secondary text-sm">{proformaSku ? t.proformaSuccess : t.successBody}</p>
        <button onClick={() => setStatus('idle')} className="mt-5 text-sm text-brand font-semibold hover:underline">
          {t.sendAnother}
        </button>
      </div>
      </>
    );
  }

  return (
    <>
    {heading}
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {/* Honeypot — hidden from sighted users, left blank by humans; bots
          that auto-fill every field get silently dropped server-side. */}
      <input
        type="text"
        name="company"
        value={company}
        onChange={e => setCompany(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        style={{ position: 'absolute', width: 1, height: 1, padding: 0, margin: -1, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0 }}
      />
      <div>
        <input
          type="text"
          placeholder={t.phName}
          value={form.name}
          onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
          className={inputClass}
        />
        {errors.name && <p className="mt-1 text-sm text-red-500">{errors.name}</p>}
      </div>

      <div>
        <input
          type="email"
          placeholder={t.phEmail}
          value={form.email}
          onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
          className={inputClass}
        />
        {errors.email && <p className="mt-1 text-sm text-red-500">{errors.email}</p>}
      </div>

      <div>
        <textarea
          rows={proformaSku ? 9 : 4}
          placeholder={t.phMessage}
          value={form.message}
          onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
          className={`${inputClass} resize-none`}
        />
        {errors.message && <p className="mt-1 text-sm text-red-500">{errors.message}</p>}
      </div>

      <p className="text-sm text-text-secondary">
        {t.notice}{' '}
        <Link href={localePath('/privacy-policy/', locale)} className="text-brand underline">
          {t.policy}
        </Link>
      </p>

      {status === 'error' && (
        <p className="text-sm text-red-500 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          {t.errorBefore}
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
    </>
  );
};

export default QuoteForm;
