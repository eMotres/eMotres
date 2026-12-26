import type { Locale } from '../i18n/locales';
import { products as englishProducts } from './products.ts';
import { productTitleSl } from './products.sl.ts';

/** Localize service diagnostics without changing request fields or enum values. */
export function shopErrorText(message: string, locale: Locale): string {
  if (locale !== 'sl') return message;
  const known: Record<string, string> = {
    'lines must be a non-empty list': 'Košarica mora vsebovati vsaj en izdelek.',
    'each line must be an object': 'Postavka naročila ni veljavna.',
    'destinationCountry must be a two-letter country code': 'Izberite državo dostave.',
    "customerType must be 'consumer' or 'business'": 'Izberite, ali kupujete kot potrošnik ali podjetje.',
    'vatId is too long to be a VAT number': 'Identifikacijska številka za DDV je predolga.',
    'a phone number with the country code is required, e.g. +386 40 123 456': 'Vnesite telefonsko številko z mednarodno klicno številko, npr. +386 40 123 456.',
    'requestId must be 8..64 characters': 'Identifikator zahtevka mora imeti od 8 do 64 znakov.',
    'the terms have changed, reload the page and read them again': 'Splošni pogoji so se spremenili. Osvežite stran in jih znova preberite.',
    'a company name is required': 'Vnesite naziv podjetja.',
    'a company registration number is required': 'Vnesite matično številko podjetja.',
    'say what the motors are for': 'Izberite, za kaj potrebujete motorje.',
    'say in what product or machine the motors will be used': 'Navedite izdelek ali stroj, v katerem bodo motorji uporabljeni.',
    'confirm that you order for the company': 'Potrdite, da naročate za podjetje.',
    'a valid customer email is required': 'Vnesite veljaven e-poštni naslov kupca.',
    'this order cannot be paid by card now': 'Tega naročila trenutno ni mogoče plačati s kartico.',
  };
  if (known[message]) return known[message];
  let match = message.match(/^at most (\d+) lines$/);
  if (match) return `Največje število postavk: ${match[1]}.`;
  match = message.match(/^unknown sku (.+)$/);
  if (match) return `Neznana oznaka SKU: ${match[1]}.`;
  match = message.match(/^quantity for (.+) is not a number$/);
  if (match) return `Količina za ${match[1]} mora biti število.`;
  match = message.match(/^quantity for (.+) must be 1\.\.(\d+)$/);
  if (match) return `Količina za ${match[1]} mora biti od 1 do ${match[2]}.`;
  match = message.match(/^(.+) is not sold online — request a quote$/);
  if (match) return `${match[1]} ni na voljo za spletni nakup — zahtevajte ponudbo.`;
  if (message.startsWith('this cart cannot be ordered online:')) return 'Tega naročila ni mogoče oddati prek spleta. Zahtevajte ponudbo.';
  return 'Zahtevka ni bilo mogoče obdelati. Poskusite znova ali pišite na sales@emotres.com.';
}

/** Translate the service's known declaration template; keep customer text verbatim.
 * Unknown templates remain verbatim: never invent the contents of a legal receipt.
 */
const WITHDRAWAL_ERRORS: Record<string, { sl: string; zh: string }> = {
  'an order reference is required': { sl: 'Vnesite številko naročila.', zh: '请输入订单编号。' },
  'a name is required': { sl: 'Vnesite ime.', zh: '请输入您的姓名。' },
  'a valid email is required': { sl: 'Vnesite veljaven e-poštni naslov.', zh: '请输入有效的电子邮箱。' },
  'the withdrawal has to be confirmed': { sl: 'Odstop od pogodbe morate potrditi.', zh: '撤约需要您确认。' },
  'we could not match this to the order — use the link in your order confirmation, or write to sales@emotres.com': {
    sl: 'Podatkov nismo mogli povezati z naročilom — uporabite povezavo v potrditvi naročila ali pišite na sales@emotres.com',
    zh: '您填写的信息与订单不符 —— 请使用订单确认中的链接，或发送邮件至 sales@emotres.com',
  },
  'we have already recorded a withdrawal of this order several times — use the link in your order confirmation, or write to sales@emotres.com': {
    sl: 'Odstop od tega naročila smo že večkrat evidentirali — uporabite povezavo v potrditvi naročila ali pišite na sales@emotres.com',
    zh: '该订单的撤约我们已多次记录 —— 请使用订单确认中的链接，或发送邮件至 sales@emotres.com',
  },
  'we have already recorded a withdrawal of this order several times — write to sales@emotres.com': {
    sl: 'Odstop od tega naročila smo že večkrat evidentirali — pišite na sales@emotres.com',
    zh: '该订单的撤约我们已多次记录 —— 请发送邮件至 sales@emotres.com',
  },
};

/** What the service said to a withdrawal; null when it is nothing the visitor can put right. */
export function withdrawalErrorText(message: string, locale: Locale): string | null {
  if (locale === 'en') return message;
  return WITHDRAWAL_ERRORS[message]?.[locale] ?? null;
}

export function withdrawalStatement(statement: string, locale: Locale): string {
  if (locale !== 'sl') return statement;
  const match = statement.match(/^I hereby give notice that I withdraw from my contract of sale of the following goods: ([\s\S]*?)\. Order ([^,]+), ordered on (\d{4}-\d{2}-\d{2})\. Consumer: ([\s\S]*?)\.(?: Note from the customer: ([\s\S]*))?$/);
  if (!match) return statement;
  let items = match[1];
  for (const product of englishProducts) items = items.replaceAll(product.title, productTitleSl(product.slug, product.title));
  return `Obveščam vas, da odstopam od pogodbe o prodaji naslednjega blaga: ${items}. Naročilo ${match[2]}, naročeno dne ${match[3]}. Potrošnik: ${match[4]}.${match[5] ? ` Opomba potrošnika: ${match[5]}` : ''}`;
}
