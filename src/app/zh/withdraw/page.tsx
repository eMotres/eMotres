import type { Metadata } from 'next';
import { languageAlternates } from '@/i18n/locales';
import TextPage from '@/components/TextPage';

export const metadata: Metadata = {
  title: '取消订单',
  description: '如何撤回或取消订单。',
  alternates: { canonical: '/zh/withdraw/', languages: languageAlternates('/withdraw/') },
  robots: { index: false, follow: true },
};

export default function Page() {
  return <TextPage doc="withdraw" locale="zh" />;
}
