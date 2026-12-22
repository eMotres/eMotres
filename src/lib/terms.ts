import type { Locale } from '../i18n/locales';

// Terms & Conditions. The text itself is in src/content/terms/<locale>.md: the
// page renders it, and scripts/export-catalogue.ts hands the same text to
// shop-service, which mails the version the buyer accepted with every order
// confirmation. English is the source; the others follow it paragraph by
// paragraph (terms.test.ts).
//
// A published version never changes. To change a word: raise TERMS_VERSION, set
// the new date, export, and deploy the service together with the site.

export const TERMS_VERSION = '3.0';
/** The day this version goes live. */
export const TERMS_DATE = '2026-12-23';

const DATE_LOCALE: Record<Locale, string> = { en: 'en-GB', sl: 'sl-SI', zh: 'zh-CN' };

export function fillTerms(markdown: string, locale: Locale): string {
  const date = new Date(`${TERMS_DATE}T12:00:00Z`).toLocaleDateString(DATE_LOCALE[locale], {
    day: 'numeric', month: locale === 'sl' ? 'numeric' : 'long', year: 'numeric', timeZone: 'UTC',
  });
  return markdown.replaceAll('\r\n', '\n').replace('{version}', TERMS_VERSION).replace('{date}', date);
}
