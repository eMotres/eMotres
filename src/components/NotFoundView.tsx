'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { localeFromPathname, localePath } from '@/i18n/locales';
import { ui } from '@/i18n/dictionaries';

const text = {
  en: {
    title: 'Page not found',
    lead: 'There is no page at this address. It may have moved, or the address has a typing error.',
    home: 'Home page',
  },
  sl: {
    title: 'Strani ni mogoče najti',
    lead: 'Na tem naslovu ni strani. Morda je bila premaknjena ali pa je v naslovu tipkarska napaka.',
    home: 'Domača stran',
  },
  zh: {
    title: '页面未找到',
    lead: '此网址没有对应的页面。页面可能已移动，或网址输入有误。',
    home: '返回首页',
  },
};

/** One file serves every wrong address, so the language comes from the address. */
export default function NotFoundView() {
  const locale = localeFromPathname(usePathname() ?? '/');
  const s = text[locale];
  const button = 'px-5 py-2.5 rounded-xl border border-brand text-sm font-semibold text-brand hover:bg-surface-secondary transition-colors';

  return (
    <main className="bg-surface-primary">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-24 text-center">
        <p className="text-sm font-semibold text-text-secondary">404</p>
        <h1 className="mt-2 text-4xl font-extrabold text-text-primary">{s.title}</h1>
        <p className="mt-4 text-lg text-text-secondary">{s.lead}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href={localePath('/shop/', locale)} className={button}>{ui[locale].nav.shop}</Link>
          <Link href={localePath('/contact-us/', locale)} className={button}>{ui[locale].contact}</Link>
          <Link href={localePath('/', locale)} className={button}>{s.home}</Link>
        </div>
      </div>
    </main>
  );
}
