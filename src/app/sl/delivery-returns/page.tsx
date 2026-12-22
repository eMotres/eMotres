import type { Metadata } from 'next';
import { languageAlternates } from '@/i18n/locales';
import TextPage from '@/components/TextPage';

export const metadata: Metadata = {
  title: 'Dostava in vračila',
  description: 'Dobavni roki, stroški dostave, garancija in preklic naročila za motorje eMotres.',
  alternates: { canonical: '/sl/delivery-returns/', languages: languageAlternates('/delivery-returns/') },
};

export default function Page() {
  return <TextPage doc="delivery-returns" locale="sl" />;
}
