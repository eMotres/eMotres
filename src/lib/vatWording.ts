// What to tell the customer about the VAT on their order, in their language.
//
// shop-service also sends a `reason` sentence, but that one is written for us:
// it is stored on the order, shown to staff and printed in the audit trail, and
// it is English. The customer-facing wording is built here from the treatment
// `kind`, which is a stable value, so the Chinese site does not fall back to an
// English sentence (the project rule: English is the source, Chinese a full
// mirror — not a partial one).

import type { Locale } from '@/i18n/dictionaries';
import { countryName } from './countries';

export function vatReason(
  kind: string,
  destinationCountry: string,
  locale: Locale,
  serverReason: string,
): string {
  const country = countryName(destinationCountry, locale);
  const en: Record<string, string> = {
    domestic: 'Delivery within Slovenia — Slovenian VAT at 22 %.',
    'eu-consumer-origin': `Delivery to ${country} — Slovenian VAT at 22 % applies.`,
    'eu-consumer-destination': `Delivery to ${country} — the VAT rate of the destination country applies.`,
    'eu-business-reverse-charge': `Supply to a VAT-registered business in ${country} — reverse charge, no VAT charged.`,
    export: `Delivery to ${country}, outside the EU — no VAT, exempt as an export once proof of exit is on file. Import duty and local tax are payable by you.`,
    manual: 'The VAT for this order has to be set by a person before it can be invoiced.',
  };
  const zh: Record<string, string> = {
    domestic: '斯洛文尼亚境内配送 —— 按斯洛文尼亚 22% 增值税计收。',
    'eu-consumer-origin': `配送至${country} —— 适用斯洛文尼亚 22% 增值税。`,
    'eu-consumer-destination': `配送至${country} —— 适用该国的增值税税率。`,
    'eu-business-reverse-charge': `向${country}已登记增值税的企业供货 —— 适用反向征收，不收取增值税。`,
    export: `配送至${country}（欧盟境外）—— 不收取增值税；取得离境凭证后按出口免税处理。进口关税及当地税费由您承担。`,
    manual: '该订单的增值税需由人工确定后方可开具发票。',
  };
  const sl: Record<string, string> = {
    domestic: 'Dostava znotraj Slovenije — slovenski DDV po stopnji 22 %.',
    'eu-consumer-origin': `Dostava v državo ${country} — uporablja se slovenski DDV po stopnji 22 %.`,
    'eu-consumer-destination': `Dostava v državo ${country} — uporablja se stopnja DDV namembne države.`,
    'eu-business-reverse-charge': `Dobava podjetju, identificiranemu za DDV, v državi ${country} — obrnjena davčna obveznost, DDV se ne obračuna.`,
    export: `Dostava v državo ${country} zunaj EU — brez DDV, oproščeno kot izvoz po pridobitvi dokazila o izstopu. Uvozne dajatve in lokalne davke krijete vi.`,
    manual: 'DDV za to naročilo mora pred izdajo računa določiti naša ekipa.',
  };
  // An unknown kind means the service grew one we do not know about yet: show
  // its own sentence rather than nothing.
  return ({ en, sl, zh }[locale])[kind] ?? (locale === 'sl' ? sl.manual : serverReason);
}
