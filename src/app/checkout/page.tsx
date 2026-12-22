import { languageAlternates } from '@/i18n/locales';
import { Metadata } from 'next';
import CheckoutView from '@/components/CheckoutView';

export const metadata: Metadata = {
  title: 'Checkout',
  description: 'Complete your order.',
  alternates: {
    canonical: '/checkout/',
    languages: languageAlternates('/checkout/'),
  },
  robots: { index: false, follow: true },
};

export default function CheckoutPage() {
  return (
    <main className="min-h-screen bg-surface-primary px-4 sm:px-6 lg:px-8 py-16">
      <div className="container mx-auto max-w-6xl">
        <h1 className="text-3xl font-extrabold text-text-primary mb-8">Checkout</h1>
        <CheckoutView locale="en" />
      </div>
    </main>
  );
}
