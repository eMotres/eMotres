import type { Locale } from '@/i18n/locales';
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
  sl: string;
  eu: boolean;
}

export const COUNTRIES: Country[] = [
  { code: 'SI', sl: 'Slovenija', en: 'Slovenia', zh: '斯洛文尼亚', eu: true },
  { code: 'AT', sl: 'Avstrija', en: 'Austria', zh: '奥地利', eu: true },
  { code: 'BE', sl: 'Belgija', en: 'Belgium', zh: '比利时', eu: true },
  { code: 'BG', sl: 'Bolgarija', en: 'Bulgaria', zh: '保加利亚', eu: true },
  { code: 'HR', sl: 'Hrvaška', en: 'Croatia', zh: '克罗地亚', eu: true },
  { code: 'CY', sl: 'Ciper', en: 'Cyprus', zh: '塞浦路斯', eu: true },
  { code: 'CZ', sl: 'Češka', en: 'Czechia', zh: '捷克', eu: true },
  { code: 'DK', sl: 'Danska', en: 'Denmark', zh: '丹麦', eu: true },
  { code: 'EE', sl: 'Estonija', en: 'Estonia', zh: '爱沙尼亚', eu: true },
  { code: 'FI', sl: 'Finska', en: 'Finland', zh: '芬兰', eu: true },
  { code: 'FR', sl: 'Francija', en: 'France', zh: '法国', eu: true },
  { code: 'DE', sl: 'Nemčija', en: 'Germany', zh: '德国', eu: true },
  { code: 'GR', sl: 'Grčija', en: 'Greece', zh: '希腊', eu: true },
  { code: 'HU', sl: 'Madžarska', en: 'Hungary', zh: '匈牙利', eu: true },
  { code: 'IE', sl: 'Irska', en: 'Ireland', zh: '爱尔兰', eu: true },
  { code: 'IT', sl: 'Italija', en: 'Italy', zh: '意大利', eu: true },
  { code: 'LV', sl: 'Latvija', en: 'Latvia', zh: '拉脱维亚', eu: true },
  { code: 'LT', sl: 'Litva', en: 'Lithuania', zh: '立陶宛', eu: true },
  { code: 'LU', sl: 'Luksemburg', en: 'Luxembourg', zh: '卢森堡', eu: true },
  { code: 'MT', sl: 'Malta', en: 'Malta', zh: '马耳他', eu: true },
  { code: 'NL', sl: 'Nizozemska', en: 'Netherlands', zh: '荷兰', eu: true },
  { code: 'PL', sl: 'Poljska', en: 'Poland', zh: '波兰', eu: true },
  { code: 'PT', sl: 'Portugalska', en: 'Portugal', zh: '葡萄牙', eu: true },
  { code: 'RO', sl: 'Romunija', en: 'Romania', zh: '罗马尼亚', eu: true },
  { code: 'SK', sl: 'Slovaška', en: 'Slovakia', zh: '斯洛伐克', eu: true },
  { code: 'ES', sl: 'Španija', en: 'Spain', zh: '西班牙', eu: true },
  { code: 'SE', sl: 'Švedska', en: 'Sweden', zh: '瑞典', eu: true },
  // Outside the EU: exempt from Slovenian VAT, but only once proof of exit is
  // on file — which is why these orders stop for a person to look at. China is
  // not here: buyers there are supplied from the factory (owner, 2026-12-22).
  { code: 'CH', sl: 'Švica', en: 'Switzerland', zh: '瑞士', eu: false },
  { code: 'GB', sl: 'Združeno kraljestvo', en: 'United Kingdom', zh: '英国', eu: false },
  { code: 'NO', sl: 'Norveška', en: 'Norway', zh: '挪威', eu: false },
  { code: 'RS', sl: 'Srbija', en: 'Serbia', zh: '塞尔维亚', eu: false },
  { code: 'TR', sl: 'Turčija', en: 'Türkiye', zh: '土耳其', eu: false },
  { code: 'UA', sl: 'Ukrajina', en: 'Ukraine', zh: '乌克兰', eu: false },
  { code: 'US', sl: 'Združene države Amerike', en: 'United States', zh: '美国', eu: false },
  { code: 'CA', sl: 'Kanada', en: 'Canada', zh: '加拿大', eu: false },
  { code: 'AE', sl: 'Združeni arabski emirati', en: 'United Arab Emirates', zh: '阿联酋', eu: false },
  { code: 'IN', sl: 'Indija', en: 'India', zh: '印度', eu: false },
  { code: 'JP', sl: 'Japonska', en: 'Japan', zh: '日本', eu: false },
  { code: 'KR', sl: 'Južna Koreja', en: 'South Korea', zh: '韩国', eu: false },
  { code: 'SG', sl: 'Singapur', en: 'Singapore', zh: '新加坡', eu: false },
  { code: 'AU', sl: 'Avstralija', en: 'Australia', zh: '澳大利亚', eu: false },
  { code: 'NZ', sl: 'Nova Zelandija', en: 'New Zealand', zh: '新西兰', eu: false },
  { code: 'BR', sl: 'Brazilija', en: 'Brazil', zh: '巴西', eu: false },
];

export function countryName(code: string, locale: Locale): string {
  const found = COUNTRIES.find(c => c.code === code);
  return found ? found[locale] : code;
}
