import { languageAlternates } from '@/i18n/locales';
import { Suspense } from 'react';
import { Metadata } from 'next';
import WithdrawView from '@/components/WithdrawView';
import { WithdrawalLead, WithdrawalModelForm } from '@/components/WithdrawalNotice';

export const metadata: Metadata = {
  title: "Odstop od pogodbe",
  description:
    "Kot potrošnik odstopite od nakupa v 14 dneh v skladu z Zakonom o varstvu potrošnikov (ZVPot-1).",
  alternates: {
    canonical: '/sl/withdraw/',
    languages: languageAlternates('/withdraw/'),
  },
};

export default function WithdrawPage() {
  return (
    <main className="min-h-screen bg-surface-primary px-4 sm:px-6 lg:px-8 py-16">
      <div className="container mx-auto max-w-3xl">
        <h1 className="text-3xl font-extrabold text-text-primary mb-8">
          
          Odstop od pogodbe
        </h1>
        {/* Server-rendered: a consumer with no JavaScript must still be
            able to read the right and take the statutory form away. */}
        <WithdrawalLead locale="sl" />

        {/* useSearchParams needs a boundary in a static export. */}
        <Suspense fallback={<p className="text-text-secondary">Nalaganje …</p>}>
          <WithdrawView locale="sl" />
        </Suspense>

        <WithdrawalModelForm locale="sl" />
      </div>
    </main>
  );
}
