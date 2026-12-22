import { localePath } from '@/i18n/locales';
/**
 * The part of the withdrawal page that must be there even with no JavaScript.
 *
 * The interactive function (WithdrawView) reads the order reference out of the
 * query string, so it is a client component behind a Suspense boundary, and in
 * a static export that means the HTML ships a "Loading…" placeholder. For an
 * ordinary page that is fine. For the one page ZVPot-1 art. 138.a obliges us
 * to keep reachable throughout the withdrawal period it is not: a consumer
 * whose browser does not run our script must still be able to read how to
 * withdraw and to take the statutory form away with them.
 *
 * So everything a consumer strictly needs — what the right is, the address to
 * send it to, and the model form itself — is rendered on the server. The
 * button is a convenience on top of it.
 */

import Link from 'next/link';
import type { Locale } from '@/i18n/dictionaries';

const t = {
  en: {
    lead: 'If you bought as a consumer, you have 14 days from the day the motor reaches you to withdraw from the contract. You do not have to give a reason, and you do not have to use any particular form — any clear statement will do. The quickest way is the form below, which records your notice and sends you a written acknowledgement straight away.',
    formTitle: 'Prefer paper or e-mail?',
    formLead: 'You can send the statutory model form instead. Print this, or copy it into an e-mail to sales@emotres.com — it carries exactly the same weight as the button above, and the date you send it is the date that counts.',
    modelTitle: 'Model withdrawal form',
    modelNote: '(complete and return this form only if you wish to withdraw from the contract)',
    modelTo: 'To MOTRES d.o.o., Kotnikova ulica 34, 1000 Ljubljana, Slovenia — sales@emotres.com:',
    modelBody: 'I/We (*) hereby give notice that I/We (*) withdraw from my/our (*) contract of sale of the following goods (*) / for the provision of the following service (*):',
    modelOrdered: 'Ordered on (*) / received on (*)',
    modelName: 'Name of consumer(s)',
    modelAddress: 'Address of consumer(s)',
    modelSignature: 'Signature of consumer(s) (only if this form is notified on paper)',
    modelDate: 'Date',
    modelDelete: '(*) Delete as appropriate.',
    policy: 'Full returns and withdrawal policy',
  },
  sl: {
  "lead": "Če ste kupili kot potrošnik, lahko od pogodbe odstopite v 14 dneh od prejema motorja. Razloga vam ni treba navesti in ni vam treba uporabiti posebnega obrazca — zadostuje vsaka nedvoumna izjava. Najhitrejši način je spodnji obrazec, ki evidentira vaše obvestilo in vam takoj pošlje pisno potrdilo o prejemu.",
  "formTitle": "Želite uporabiti papir ali e-pošto?",
  "formLead": "Namesto tega lahko pošljete zakonsko predpisani vzorčni obrazec. Natisnite ga ali kopirajte v e-poštno sporočilo na sales@emotres.com — ima enako veljavo kot zgornji gumb, upošteva pa se datum pošiljanja.",
  "modelTitle": "Obrazec za uveljavitev pravice potrošnika do odstopa od pogodbe (Obr. OP)",
  "modelNote": "(ta obrazec izpolnite in pošljite nazaj le, če želite odstopiti od pogodbe)",
  "modelTo": "Na: MOTRES d.o.o., Kotnikova ulica 34, 1000 Ljubljana, Slovenija — sales@emotres.com:",
  "modelBody": "Obveščam/obveščamo (*) vas, da odstopam/odstopamo (*) od pogodbe za prodajo tega blaga (*) / za zagotovitev te storitve (*):",
  "modelOrdered": "Naročeno dne (*) / prejeto dne (*)",
  "modelName": "Ime potrošnika/potrošnikov",
  "modelAddress": "Naslov potrošnika/potrošnikov",
  "modelSignature": "Podpis potrošnika/potrošnikov (samo, če se obrazec pošlje v papirni obliki)",
  "modelDate": "Datum",
  "modelDelete": "(*) Po potrebi se črta.",
  "policy": "Celotna pravila o vračilu in odstopu od pogodbe"
},
  zh: {
    lead: '若您以消费者身份购买，自收到电机之日起 14 天内可撤销合同。无需说明理由，也不必使用任何特定表格 —— 任何明确的声明均可。最快的方式是下面的表单，它会记录您的通知并立即向您发送书面确认。',
    formTitle: '更习惯纸质或邮件？',
    formLead: '您也可以使用法定范本表格。打印本表格，或将其复制到发往 sales@emotres.com 的邮件中 —— 其效力与上面的按钮完全相同，并以您发出的日期为准。',
    modelTitle: '撤约范本表格',
    modelNote: '（仅在您希望撤销合同时填写并寄回本表格）',
    modelTo: '致 MOTRES d.o.o.，Kotnikova ulica 34, 1000 Ljubljana, Slovenia —— sales@emotres.com：',
    modelBody: '本人／我们（*）特此通知，本人／我们（*）撤销关于以下货物的买卖合同（*）／以下服务的提供合同（*）：',
    modelOrdered: '订购日期（*）／收货日期（*）',
    modelName: '消费者姓名',
    modelAddress: '消费者地址',
    modelSignature: '消费者签名（仅在以纸质形式提交时）',
    modelDate: '日期',
    modelDelete: '（*）请删除不适用者。',
    policy: '完整的退货与撤约政策',
  },
} as const;

export function WithdrawalLead({ locale = 'en' }: { locale?: Locale }) {
  return <p className="text-text-secondary mb-8">{t[locale].lead}</p>;
}

export function WithdrawalModelForm({ locale = 'en' }: { locale?: Locale }) {
  const s = t[locale];
  const policyHref = localePath('/delivery-returns/', locale);
  const line = <span className="inline-block border-b border-dashed border-gray-400 w-56 align-bottom" />;

  return (
    <section className="border-t border-gray-200 mt-10 pt-8">
      <h2 className="font-bold text-text-primary mb-2">{s.formTitle}</h2>
      <p className="text-sm text-text-secondary mb-4">{s.formLead}</p>

      {/* Annex I(B) of Directive 2011/83/EU, which the Slovenian Pravilnik
          (Ur. l. RS 139/22, Obr. OP) reproduces. */}
      <div className="rounded-lg border border-gray-300 p-5 text-sm text-text-secondary space-y-3">
        <p className="font-bold text-text-primary">{s.modelTitle}</p>
        <p className="italic">{s.modelNote}</p>
        <p>{s.modelTo}</p>
        <p>{s.modelBody}</p>
        <p className="border-b border-dashed border-gray-400 h-6" />
        <p className="border-b border-dashed border-gray-400 h-6" />
        <p>{s.modelOrdered}: {line}</p>
        <p>{s.modelName}: {line}</p>
        <p>{s.modelAddress}: {line}</p>
        <p>{s.modelSignature}: {line}</p>
        <p>{s.modelDate}: {line}</p>
        <p className="italic text-xs">{s.modelDelete}</p>
      </div>

      <Link href={policyHref} className="mt-4 inline-block text-sm text-brand hover:underline">
        {s.policy} →
      </Link>
    </section>
  );
}
