import { languageAlternates } from '@/i18n/locales';
import { Metadata } from 'next';
import CheckoutView from '@/components/CheckoutView';

export const metadata: Metadata = {
  title: '结账',
  description: '完成您的订单。',
  alternates: {
    canonical: '/zh/checkout/',
    languages: languageAlternates('/checkout/'),
  },
  robots: { index: false, follow: true },
};

export default function CheckoutPageZh() {
  return (
    <main className="min-h-screen bg-surface-primary px-4 sm:px-6 lg:px-8 py-16">
      <div className="container mx-auto max-w-6xl">
        <h1 className="text-3xl font-extrabold text-text-primary mb-8">结账</h1>
        <CheckoutView locale="zh" />
      </div>
    </main>
  );
}
