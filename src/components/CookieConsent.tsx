'use client';
import { localePath } from '@/i18n/locales';


// Asks before Google Analytics or Google Ads is loaded. "Reject" is as easy as
// "Accept", nothing is ticked in advance, and the same panel opens again from
// the footer, because taking consent back must be as easy as giving it.

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { localeFromPathname } from '@/i18n/dictionaries';
import { onConsentOpen, readConsent, saveConsent, useConsent, type Consent } from '@/lib/consent';
import { forgetGoogle, googleLoaded, loadGoogle, loadedFor } from '@/lib/gtag';

const t = {
  en: {
    title: 'May we use Google Analytics and Google Ads?',
    body: 'MOTRES d.o.o. asks your permission to use Google Analytics, which shows us which pages are visited, and Google Ads, which shows us whether one of our ads led to an enquiry. Both use cookies and send data about your visit, browser and device to Google, also in the United States. Neither is loaded unless you agree, and the site works the same either way. You can withdraw your consent at any time under “Cookie settings” at the bottom of the page. Data, storage periods and recipients:',
    policy: 'Privacy Policy',
    accept: 'Accept both',
    reject: 'Reject both',
    choose: 'Choose',
    analytics: 'Google Analytics: which pages are visited',
    ads: 'Google Ads: whether an ad led to an enquiry',
    save: 'Save my choice',
  },
  sl: {
  "title": "Ali smemo uporabljati Google Analytics in Google Ads?",
  "body": "MOTRES d.o.o. vas prosi za privolitev za uporabo storitve Google Analytics, ki nam pokaže, katere strani obiskujete, in storitve Google Ads, ki nam pokaže, ali je kateri od naših oglasov privedel do povpraševanja. Obe uporabljata piškotke in Googlu, tudi v Združene države Amerike, pošiljata podatke o vašem obisku, brskalniku in napravi. Nobena se ne naloži brez vaše privolitve, spletno mesto pa v obeh primerih deluje enako. Privolitev lahko kadar koli prekličete v razdelku »Nastavitve piškotkov« na dnu strani. Podatki, roki hrambe in uporabniki podatkov:",
  "policy": "Politika zasebnosti",
  "accept": "Sprejmi oboje",
  "reject": "Zavrni oboje",
  "choose": "Izberi",
  "analytics": "Google Analytics: katere strani so obiskane",
  "ads": "Google Ads: ali je oglas privedel do povpraševanja",
  "save": "Shrani mojo izbiro"
},
  zh: {
    title: '我们可以使用 Google Analytics 和 Google Ads 吗？',
    body: 'MOTRES d.o.o. 请求您的同意，以使用 Google Analytics（了解哪些页面被访问）和 Google Ads（了解我们的广告是否带来询价）。两者都使用 Cookie，并将您的访问、浏览器和设备数据发送给 Google（包括在美国）。未经您同意，两者均不会加载；无论您如何选择，网站功能都不受影响。您可以随时通过页面底部的“Cookie 设置”撤回同意。有关数据、保存期限和接收方，请参阅：',
    policy: '隐私政策',
    accept: '全部接受',
    reject: '全部拒绝',
    choose: '自行选择',
    analytics: 'Google Analytics：哪些页面被访问',
    ads: 'Google Ads：广告是否带来询价',
    save: '保存我的选择',
  },
} as const;

export default function CookieConsent() {
  const locale = localeFromPathname(usePathname() || '/');
  const s = t[locale];
  const consent = useConsent();
  const [reopened, setReopened] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [draft, setDraft] = useState<Consent>({ analytics: false, ads: false });
  const panel = useRef<HTMLDivElement>(null);
  const analytics = consent?.analytics ?? false;
  const ads = consent?.ads ?? false;

  useEffect(() => {
    if (consent === undefined) return; // static HTML, nothing is known yet
    const now = { analytics, ads };
    // Also clears what this site set in the years before it asked.
    forgetGoogle(now);
    if (!googleLoaded()) loadGoogle(now);
    // A loaded script cannot be taken out of a page, or given a second
    // purpose afterwards: start the page again with the new choice. Also
    // reached when the choice is changed in another tab.
    else if (!loadedFor(now)) window.location.reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `consent` is a new object each time
  }, [consent === undefined, analytics, ads]);

  useEffect(
    () =>
      onConsentOpen(() => {
        setDraft(readConsent() ?? { analytics: false, ads: false });
        setReopened(true);
        setChoosing(true);
      }),
    [],
  );

  useEffect(() => {
    if (reopened) panel.current?.focus();
  }, [reopened]);

  // undefined: still the static HTML, where nobody's choice is known.
  if (consent === undefined || (consent !== null && !reopened)) return null;

  function decide(choice: Consent) {
    saveConsent(choice);
    setReopened(false);
    setChoosing(false);
  }

  const button =
    'min-h-11 px-5 py-2.5 rounded-xl border border-brand text-sm font-semibold text-brand bg-surface-primary hover:bg-surface-secondary transition-colors';

  return (
    <div
      ref={panel}
      tabIndex={-1}
      role="region"
      aria-label={s.title}
      className="fixed inset-x-0 bottom-0 z-50 max-h-[85vh] overflow-y-auto bg-surface-primary border-t border-border shadow-[0_-4px_24px_rgba(0,0,0,0.12)] focus:outline-none"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <p className="font-bold text-text-primary mb-1">{s.title}</p>
        <p className="text-sm text-text-secondary leading-relaxed">
          {s.body}{' '}
          <Link href={localePath('/privacy-policy/', locale)} className="text-brand underline">
            {s.policy}
          </Link>
        </p>

        {choosing && (
          <div className="mt-4 space-y-2">
            {(['analytics', 'ads'] as const).map(key => (
              <label key={key} className="flex items-center gap-3 text-sm text-text-primary cursor-pointer">
                <input
                  type="checkbox"
                  className="w-5 h-5 accent-brand"
                  checked={draft[key]}
                  onChange={e => setDraft({ ...draft, [key]: e.target.checked })}
                />
                {s[key]}
              </label>
            ))}
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className={button} onClick={() => decide({ analytics: false, ads: false })}>
            {s.reject}
          </button>
          <button type="button" className={button} onClick={() => decide({ analytics: true, ads: true })}>
            {s.accept}
          </button>
          {choosing ? (
            <button type="button" className={button} onClick={() => decide(draft)}>
              {s.save}
            </button>
          ) : (
            <button type="button" className={button} onClick={() => setChoosing(true)}>
              {s.choose}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
