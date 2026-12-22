import type { Metadata } from 'next';
import { languageAlternates } from '@/i18n/locales';
import TextPage from '@/components/TextPage';

export const metadata: Metadata = {
  title: '企业客户条款与条件',
  description: '企业在 emotres.com 向 MOTRES d.o.o. 购买现货电机的条款与条件。',
  alternates: { canonical: '/zh/terms-conditions/', languages: languageAlternates('/terms-conditions/') },
};

export default function TermsPage() {
  return <TextPage doc="terms" locale="zh" />;
}
