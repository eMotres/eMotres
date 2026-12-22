import { languageAlternates } from '@/i18n/locales';
import { Metadata } from 'next';
import CheckoutView from '@/components/CheckoutView';

export const metadata: Metadata = {
  title: "Zaključek nakupa",
  description: "Zaključite naročilo.",
  alternates: {
    canonical: '/sl/checkout/',
    languages: languageAlternates('/checkout/'),
  },
  robots: { index: false, follow: true },
};

export default function CheckoutPage() {
  return (
    <main className="min-h-screen bg-surface-primary px-4 sm:px-6 lg:px-8 py-16">
      <div className="container mx-auto max-w-6xl">
        <h1 className="text-3xl font-extrabold text-text-primary mb-8">Zaključek nakupa</h1>
        <CheckoutView locale="sl" />
      </div>
    </main>
  );
}
