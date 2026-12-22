import type { Metadata } from 'next';
import { languageAlternates } from '@/i18n/locales';
import TextPage from '@/components/TextPage';

export const metadata: Metadata = {
  title: 'Delivery & Returns',
  description: 'Delivery times, shipping costs, guarantee and cancellation for eMotres motors.',
  alternates: { canonical: '/delivery-returns/', languages: languageAlternates('/delivery-returns/') },
};

export default function Page() {
  return <TextPage doc="delivery-returns" locale="en" />;
}
