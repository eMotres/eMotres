// Delivery countries offered at checkout.
//
// The list is deliberately short: these are the places we are set up to ship
// to and invoice correctly. A country missing from it is not a country we
// refuse — it is one that goes through sales, because the VAT and the
// paperwork for it have not been settled in advance.
//
// `eu` drives nothing on its own; VAT is decided by shop-service. It is here
// only so the form can explain itself.

export interface Country {
  code: string;
  en: string;
  zh: string;
  eu: boolean;
}

export const COUNTRIES: Country[] = [
  { code: 'SI', en: 'Slovenia', zh: '斯洛文尼亚', eu: true },
  { code: 'AT', en: 'Austria', zh: '奥地利', eu: true },
  { code: 'BE', en: 'Belgium', zh: '比利时', eu: true },
  { code: 'BG', en: 'Bulgaria', zh: '保加利亚', eu: true },
  { code: 'HR', en: 'Croatia', zh: '克罗地亚', eu: true },
  { code: 'CY', en: 'Cyprus', zh: '塞浦路斯', eu: true },
  { code: 'CZ', en: 'Czechia', zh: '捷克', eu: true },
  { code: 'DK', en: 'Denmark', zh: '丹麦', eu: true },
  { code: 'EE', en: 'Estonia', zh: '爱沙尼亚', eu: true },
  { code: 'FI', en: 'Finland', zh: '芬兰', eu: true },
  { code: 'FR', en: 'France', zh: '法国', eu: true },
  { code: 'DE', en: 'Germany', zh: '德国', eu: true },
  { code: 'GR', en: 'Greece', zh: '希腊', eu: true },
  { code: 'HU', en: 'Hungary', zh: '匈牙利', eu: true },
  { code: 'IE', en: 'Ireland', zh: '爱尔兰', eu: true },
  { code: 'IT', en: 'Italy', zh: '意大利', eu: true },
  { code: 'LV', en: 'Latvia', zh: '拉脱维亚', eu: true },
  { code: 'LT', en: 'Lithuania', zh: '立陶宛', eu: true },
  { code: 'LU', en: 'Luxembourg', zh: '卢森堡', eu: true },
  { code: 'MT', en: 'Malta', zh: '马耳他', eu: true },
  { code: 'NL', en: 'Netherlands', zh: '荷兰', eu: true },
  { code: 'PL', en: 'Poland', zh: '波兰', eu: true },
  { code: 'PT', en: 'Portugal', zh: '葡萄牙', eu: true },
  { code: 'RO', en: 'Romania', zh: '罗马尼亚', eu: true },
  { code: 'SK', en: 'Slovakia', zh: '斯洛伐克', eu: true },
  { code: 'ES', en: 'Spain', zh: '西班牙', eu: true },
  { code: 'SE', en: 'Sweden', zh: '瑞典', eu: true },
  // Outside the EU: exempt from Slovenian VAT, but only once proof of exit is
  // on file — which is why these orders stop for a person to look at.
  { code: 'CH', en: 'Switzerland', zh: '瑞士', eu: false },
  { code: 'GB', en: 'United Kingdom', zh: '英国', eu: false },
  { code: 'NO', en: 'Norway', zh: '挪威', eu: false },
  { code: 'RS', en: 'Serbia', zh: '塞尔维亚', eu: false },
  { code: 'TR', en: 'Türkiye', zh: '土耳其', eu: false },
  { code: 'UA', en: 'Ukraine', zh: '乌克兰', eu: false },
  { code: 'US', en: 'United States', zh: '美国', eu: false },
  { code: 'CA', en: 'Canada', zh: '加拿大', eu: false },
  { code: 'AE', en: 'United Arab Emirates', zh: '阿联酋', eu: false },
  { code: 'IN', en: 'India', zh: '印度', eu: false },
  { code: 'CN', en: 'China', zh: '中国', eu: false },
  { code: 'JP', en: 'Japan', zh: '日本', eu: false },
  { code: 'KR', en: 'South Korea', zh: '韩国', eu: false },
  { code: 'SG', en: 'Singapore', zh: '新加坡', eu: false },
  { code: 'AU', en: 'Australia', zh: '澳大利亚', eu: false },
  { code: 'NZ', en: 'New Zealand', zh: '新西兰', eu: false },
  { code: 'BR', en: 'Brazil', zh: '巴西', eu: false },
];

export function countryName(code: string, locale: 'en' | 'zh'): string {
  const found = COUNTRIES.find(c => c.code === code);
  return found ? found[locale] : code;
}
