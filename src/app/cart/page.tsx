import { languageAlternates } from '@/i18n/locales';
import { Metadata } from 'next';
import CartView from '@/components/CartView';

export const metadata: Metadata = {
  title: 'Your cart',
  description: 'The motors you have selected.',
  alternates: {
    canonical: '/cart/',
    languages: languageAlternates('/cart/'),
  },
  // A cart is one person's working state, not a page for search results.
  robots: { index: false, follow: true },
};

export default function CartPage() {
  return (
    <main className="min-h-screen bg-surface-primary px-4 sm:px-6 lg:px-8 py-16">
      <div className="container mx-auto max-w-4xl">
        <h1 className="text-3xl font-extrabold text-text-primary mb-8">Your cart</h1>
        <CartView locale="en" />
      </div>
    </main>
  );
}
