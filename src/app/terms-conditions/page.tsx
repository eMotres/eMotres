import type { Metadata } from 'next';
import { languageAlternates } from '@/i18n/locales';
import TextPage from '@/components/TextPage';

export const metadata: Metadata = {
  title: 'Terms & Conditions for companies',
  description: 'Terms & Conditions for companies that buy motors in stock from MOTRES d.o.o. on emotres.com.',
  alternates: { canonical: '/terms-conditions/', languages: languageAlternates('/terms-conditions/') },
};

export default function TermsPage() {
  return <TextPage doc="terms" locale="en" />;
}
