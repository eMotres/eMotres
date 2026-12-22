'use client';

import { usePathname } from 'next/navigation';
import { ui, localeFromPathname } from '@/i18n/dictionaries';
import { openConsentSettings } from '@/lib/consent';

/** Opens the consent panel again, from the footer or from inside a text. */
export default function CookieSettingsButton({
  className = 'text-brand underline cursor-pointer',
}: {
  className?: string;
}) {
  const locale = localeFromPathname(usePathname() || '/');
  return (
    <button type="button" onClick={openConsentSettings} className={className}>
      {ui[locale].footer.cookies}
    </button>
  );
}
