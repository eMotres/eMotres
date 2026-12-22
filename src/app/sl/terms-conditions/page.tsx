import type { Metadata } from 'next';
import { languageAlternates } from '@/i18n/locales';
import TextPage from '@/components/TextPage';

export const metadata: Metadata = {
  title: 'Splošni pogoji za podjetja',
  description: 'Splošni pogoji za podjetja, ki na emotres.com kupujejo motorje na zalogi pri družbi MOTRES d.o.o.',
  alternates: { canonical: '/sl/terms-conditions/', languages: languageAlternates('/terms-conditions/') },
};

export default function TermsPage() {
  return <TextPage doc="terms" locale="sl" />;
}
