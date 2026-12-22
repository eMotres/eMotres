import type { Metadata } from 'next';
import { languageAlternates } from '@/i18n/locales';
import TextPage from '@/components/TextPage';

export const metadata: Metadata = {
  title: '配送与退货',
  description: 'eMotres 电机的交付时间、运费、保修及订单取消说明。',
  alternates: { canonical: '/zh/delivery-returns/', languages: languageAlternates('/delivery-returns/') },
};

export default function Page() {
  return <TextPage doc="delivery-returns" locale="zh" />;
}
