export { locales, localeFromPathname } from './locales';
export type { Locale } from './locales';

// Shared UI chrome strings (navbar etc.). Page bodies are translated in the
// /zh page files themselves.
export const ui = {
  en: {
    nav: {
      shop: 'Shop',
      technology: 'Technology',
      services: 'Services',
      news: 'News',
      blog: 'Blog',
      faq: 'FAQ',
    },
    contact: 'Contact',
    quote: 'Get a Quote',
    menu: 'Open or close the menu',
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
  sl: {
  "nav": {
    "shop": "Trgovina",
    "technology": "Tehnologija",
    "services": "Storitve",
    "news": "Novice",
    "blog": "Blog",
    "faq": "Pogosta vprašanja"
  },
  "contact": "Kontakt",
  "quote": "Pridobite ponudbo",
  "menu": "Odpri ali zapri meni",
  "footer": {
    "company": "Podjetje",
    "support": "Podpora",
    "connect": "Povežite se z nami",
    "service": "Storitve",
    "technology": "Tehnologija",
    "contacts": "Kontakti",
    "faq": "Pogosta vprašanja",
    "getQuote": "Pridobite ponudbo",
    "terms": "Splošni pogoji",
    "delivery": "Dostava in vračila",
    "withdraw": "kliknite tukaj za odstop od pogodbe",
    "privacy": "Politika zasebnosti",
    "cookies": "Nastavitve piškotkov",
    "rights": "Vse pravice pridržane.",
    "regNo": "Matična št.: ",
    "vat": "ID za DDV: "
  }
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
    menu: '打开或关闭菜单',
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
