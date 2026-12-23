// Google Analytics 4 and Google Ads, loaded only after the visitor agrees.
//
// The two are separate choices (src/lib/consent.ts). Nothing in this file runs
// before a "yes": the script is not in the page, it is added by loadGoogle().

import { readConsent, type Consent } from './consent';
import { carriesOrderKey } from './orderKey';

export const GA_ID = 'G-6BEVZ36QEB';
export const GOOGLE_ADS_ID = 'AW-796970697';

// Conversion label from Google Ads.
//   Google Ads → Goals → Conversions → the action for the form submit. Google
//   shows send_to: 'AW-796970697/XXXX'; this is the part after the slash.
export const ADS_LEAD_CONVERSION_LABEL = 'MSqtCOaQmcUcEMmdg_wC';

type GoogleWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
} & Record<string, unknown>;

const SCRIPT_ID = 'google-tag';
let loadedWith: Consent | null = null;

export function googleLoaded(): boolean {
  return document.getElementById(SCRIPT_ID) !== null;
}

/** Was the script loaded for exactly this choice? */
export function loadedFor(consent: Consent): boolean {
  return loadedWith?.analytics === consent.analytics && loadedWith?.ads === consent.ads;
}

/**
 * An order link carries the key that opens the order, and Google's tag reports
 * the address of every page. So Google is never loaded in a document that was
 * opened with such a link, not even after moving on inside the site: "back"
 * would report the link. Links with a key are always opened as a new document.
 */
function openedWithOrderKey(): boolean {
  const opened = performance.getEntriesByType('navigation')[0]?.name ?? '';
  return carriesOrderKey(window.location.search) || carriesOrderKey(opened);
}

export function loadGoogle(consent: Consent): void {
  if (googleLoaded() || !(consent.analytics || consent.ads) || openedWithOrderKey()) return;
  loadedWith = { ...consent };
  const w = window as unknown as GoogleWindow;
  w.dataLayer = w.dataLayer || [];
  // Google's tag reads the `arguments` object itself, not an array.
  w.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer!.push(arguments);
  };
  w.gtag('consent', 'default', {
    analytics_storage: consent.analytics ? 'granted' : 'denied',
    ad_storage: consent.ads ? 'granted' : 'denied',
    ad_user_data: consent.ads ? 'granted' : 'denied',
    // We measure whether an ad led to an enquiry. We do not build audiences.
    ad_personalization: 'denied',
  });
  // Without a yes to Ads, an ad's click id in the address is not passed on.
  if (!consent.ads) w.gtag('set', 'ads_data_redaction', true);
  w.gtag('js', new Date());
  if (consent.analytics) {
    w[`ga-disable-${GA_ID}`] = false; // set while nobody had agreed yet
    w.gtag('config', GA_ID, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
  }
  if (consent.ads) {
    w.gtag('config', GOOGLE_ADS_ID, { allow_ad_personalization_signals: false });
  }
  const script = document.createElement('script');
  script.id = SCRIPT_ID;
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${consent.analytics ? GA_ID : GOOGLE_ADS_ID}`;
  document.head.appendChild(script);
}

/** Stop what the visitor has not agreed to, and delete what it stored here. */
export function forgetGoogle(consent: Consent): void {
  const w = window as unknown as GoogleWindow;
  if (!consent.analytics) w[`ga-disable-${GA_ID}`] = true;
  w.gtag?.('consent', 'update', {
    analytics_storage: consent.analytics ? 'granted' : 'denied',
    ad_storage: consent.ads ? 'granted' : 'denied',
    ad_user_data: consent.ads ? 'granted' : 'denied',
    ad_personalization: 'denied',
  });
  const unwanted = [
    ...(consent.analytics ? [] : ['_ga', '_gid', '_gat']),
    ...(consent.ads ? [] : ['_gcl', '_gac']),
  ];
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (unwanted.some(prefix => key.startsWith(prefix))) window.localStorage.removeItem(key);
    }
  } catch {
    // no storage, nothing stored
  }
  const host = window.location.hostname;
  const parent = host.split('.').slice(-2).join('.');
  for (const part of document.cookie.split(';')) {
    const name = part.split('=')[0].trim();
    if (!unwanted.some(prefix => name.startsWith(prefix))) continue;
    for (const domain of ['', `; domain=${host}`, `; domain=${parent}`]) {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
    }
  }
}

/**
 * Report a successful lead (quote / contact form submission), to the services
 * the visitor agreed to. Call ONLY after a confirmed-successful submission.
 */
export function trackLead(source: string): void {
  if (typeof window === 'undefined') return;
  const gtag = (window as unknown as GoogleWindow).gtag;
  const consent = readConsent();
  if (typeof gtag !== 'function' || !consent) return;

  if (consent.analytics) {
    gtag('event', 'generate_lead', {
      send_to: GA_ID,
      currency: 'EUR',
      event_category: 'form',
      event_label: source,
    });
  }
  if (consent.ads && ADS_LEAD_CONVERSION_LABEL) {
    gtag('event', 'conversion', {
      send_to: `${GOOGLE_ADS_ID}/${ADS_LEAD_CONVERSION_LABEL}`,
    });
  }
}
