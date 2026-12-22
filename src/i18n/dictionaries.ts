// Lightweight i18n for the additive Chinese (/zh) subtree.
// English lives at the root and is the default; Simplified Chinese lives under /zh.
// No middleware / no URL changes to the existing English site (ads-safe).

export type Locale = 'en' | 'zh';

export const locales: Locale[] = ['en', 'zh'];

/** Detect locale from a pathname ('/zh' or '/zh/...' => 'zh', else 'en'). */
export function localeFromPathname(pathname: string): Locale {
  return pathname === '/zh' || pathname.startsWith('/zh/') ? 'zh' : 'en';
}

// Shared UI chrome strings (navbar etc.). Page bodies are translated in the
// /zh page files themselves.
export const ui = {
  en: {
    nav: {
      shop: 'Motors',
      technology: 'Technology',
      services: 'Services',
      news: 'News',
      blog: 'Blog',
      faq: 'FAQ',
    },
    contact: 'Contact',
    quote: 'Get a Quote',
    footer: {
      company: 'Company',
      support: 'Support',
      connect: 'Connect',
      service: 'Service',
      technology: 'Technology',
      contacts: 'Contacts',
      faq: 'FAQ',
      getQuote: 'Get a Quote',
      terms: 'Terms & Conditions',
      delivery: 'Delivery & Returns',
      withdraw: 'Click here to withdraw from the contract',
      privacy: 'Privacy Policy',
      cookies: 'Cookie settings',
      rights: 'All rights reserved.',
      // The trailing space is the separator before the number; the Chinese
      // labels end in a full-width colon, which already carries its own space.
      regNo: 'Reg. No.: ',
      vat: 'VAT: ',
    },
  },
  zh: {
    nav: {
      shop: '电机产品',
      technology: '核心技术',
      services: '定制服务',
      news: '新闻',
      blog: '技术博客',
      faq: '常见问题',
    },
    contact: '联系我们',
    quote: '获取报价',
    footer: {
      company: '公司',
      support: '支持',
      connect: '关注我们',
      service: '定制服务',
      technology: '核心技术',
      contacts: '联系方式',
      faq: '常见问题',
      getQuote: '获取报价',
      terms: '条款与条件',
      delivery: '配送与退货',
      withdraw: '点击此处撤销合同',
      privacy: '隐私政策',
      cookies: 'Cookie 设置',
      rights: '保留所有权利。',
      regNo: '注册号：',
      vat: '增值税号：',
    },
  },
} as const;
