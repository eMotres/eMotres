import type { Metadata } from 'next';
import { languageAlternates } from '@/i18n/locales';
import TextPage from '@/components/TextPage';

export const metadata: Metadata = {
  // The address can carry the key of an order; no other page gets to see it.
  referrer: 'no-referrer',
  title: 'Cancelling an order',
  description: 'How to take back or cancel an order.',
  alternates: { canonical: '/withdraw/', languages: languageAlternates('/withdraw/') },
  robots: { index: false, follow: true },
};

export default function Page() {
  return <TextPage doc="withdraw" locale="en" />;
}
