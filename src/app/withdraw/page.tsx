import { Suspense } from 'react';
import { Metadata } from 'next';
import WithdrawView from '@/components/WithdrawView';

export const metadata: Metadata = {
  title: 'Withdraw from the contract',
  description:
    'Withdraw from a purchase within 14 days, as a consumer, under the Slovenian Consumer Protection Act (ZVPot-1).',
  alternates: {
    canonical: '/withdraw/',
    languages: { en: '/withdraw/', 'zh-CN': '/zh/withdraw/' },
  },
};

export default function WithdrawPage() {
  return (
    <main className="min-h-screen bg-surface-primary px-4 sm:px-6 lg:px-8 py-16">
      <div className="container mx-auto max-w-3xl">
        <h1 className="text-3xl font-extrabold text-text-primary mb-8">
          Withdraw from the contract
        </h1>
        {/* useSearchParams needs a boundary in a static export. */}
        <Suspense fallback={<p className="text-text-secondary">Loading…</p>}>
          <WithdrawView locale="en" />
        </Suspense>
      </div>
    </main>
  );
}
