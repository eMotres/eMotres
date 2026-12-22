import type { Metadata } from 'next';
import { languageAlternates } from '@/i18n/locales';
import TextPage from '@/components/TextPage';

export const metadata: Metadata = {
  title: 'Preklic naročila',
  description: 'Kako umakniti ali preklicati naročilo.',
  alternates: { canonical: '/sl/withdraw/', languages: languageAlternates('/withdraw/') },
  robots: { index: false, follow: true },
};

export default function Page() {
  return <TextPage doc="withdraw" locale="sl" />;
}
