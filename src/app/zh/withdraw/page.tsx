import { Suspense } from 'react';
import { Metadata } from 'next';
import WithdrawView from '@/components/WithdrawView';

export const metadata: Metadata = {
  title: '撤销合同',
  description: '依据斯洛文尼亚消费者保护法（ZVPot-1），消费者可在 14 天内撤销购买合同。',
  alternates: {
    canonical: '/zh/withdraw/',
    languages: { en: '/withdraw/', 'zh-CN': '/zh/withdraw/' },
  },
};

export default function WithdrawPageZh() {
  return (
    <main className="min-h-screen bg-surface-primary px-4 sm:px-6 lg:px-8 py-16">
      <div className="container mx-auto max-w-3xl">
        <h1 className="text-3xl font-extrabold text-text-primary mb-8">撤销合同</h1>
        <Suspense fallback={<p className="text-text-secondary">加载中…</p>}>
          <WithdrawView locale="zh" />
        </Suspense>
      </div>
    </main>
  );
}
