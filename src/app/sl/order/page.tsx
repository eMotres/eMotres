import { languageAlternates } from '@/i18n/locales';
import { Suspense } from 'react';
import { Metadata } from 'next';
import OrderStatusView from '@/components/OrderStatusView';

export const metadata: Metadata = {
  // The address can carry the key of an order; no other page gets to see it.
  referrer: 'no-referrer',
  title: "Vaše naročilo",
  description: "Stanje vašega naročila.",
  alternates: {
    canonical: '/sl/order/',
    languages: languageAlternates('/order/'),
  },
  // The reference and token live in the query string: this must never be
  // indexed, and the link is the customer's to keep.
  robots: { index: false, follow: false },
};

export default function OrderPage() {
  return (
    <main className="min-h-screen bg-surface-primary px-4 sm:px-6 lg:px-8 py-16">
      <div className="container mx-auto max-w-3xl">
        <h1 className="text-3xl font-extrabold text-text-primary mb-8">Vaše naročilo</h1>
        {/* useSearchParams needs a boundary in a static export. */}
        <Suspense fallback={<p className="text-text-secondary">Iskanje …</p>}>
          <OrderStatusView locale="sl" />
        </Suspense>
      </div>
    </main>
  );
}
