import { languageAlternates } from '@/i18n/locales';
import { Suspense } from 'react';
import { Metadata } from 'next';
import OrderStatusView from '@/components/OrderStatusView';

export const metadata: Metadata = {
  // The address can carry the key of an order; no other page gets to see it.
  referrer: 'no-referrer',
  title: '您的订单',
  description: '您的订单状态。',
  alternates: {
    canonical: '/zh/order/',
    languages: languageAlternates('/order/'),
  },
  robots: { index: false, follow: false },
};

export default function OrderPageZh() {
  return (
    <main className="min-h-screen bg-surface-primary px-4 sm:px-6 lg:px-8 py-16">
      <div className="container mx-auto max-w-3xl">
        <h1 className="text-3xl font-extrabold text-text-primary mb-8">您的订单</h1>
        <Suspense fallback={<p className="text-text-secondary">正在查询…</p>}>
          <OrderStatusView locale="zh" />
        </Suspense>
      </div>
    </main>
  );
}
