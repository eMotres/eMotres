import { languageAlternates } from '@/i18n/locales';
import { Metadata } from 'next';
import CartView from '@/components/CartView';

export const metadata: Metadata = {
  title: '您的购物车',
  description: '您已选择的电机。',
  alternates: {
    canonical: '/zh/cart/',
    languages: languageAlternates('/cart/'),
  },
  robots: { index: false, follow: true },
};

export default function CartPageZh() {
  return (
    <main className="min-h-screen bg-surface-primary px-4 sm:px-6 lg:px-8 py-16">
      <div className="container mx-auto max-w-4xl">
        <h1 className="text-3xl font-extrabold text-text-primary mb-8">您的购物车</h1>
        <CartView locale="zh" />
      </div>
    </main>
  );
}
