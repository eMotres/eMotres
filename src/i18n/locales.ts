// Add a locale here and supply its page and component translations.
export const localeConfig = [
  { code: 'sl', prefix: '/sl', name: 'Slovenščina', htmlLang: 'sl', hreflang: 'sl' },
  { code: 'en', prefix: '', name: 'English', htmlLang: 'en', hreflang: 'en' },
  { code: 'zh', prefix: '/zh', name: '中文', htmlLang: 'zh-CN', hreflang: 'zh-CN' },
] as const;
export type Locale = typeof localeConfig[number]['code'];
export const locales = localeConfig.map(locale => locale.code);
export function localeFromPathname(pathname: string): Locale {
  return localeConfig.find(({ prefix }) => prefix &&
    (pathname === prefix || pathname.startsWith(`${prefix}/`)))?.code ?? 'en';
}
export function localeInfo(locale: Locale) {
  return localeConfig.find(entry => entry.code === locale)!;
}
export function sourcePath(pathname: string): string {
  const { prefix } = localeInfo(localeFromPathname(pathname));
  return pathname.slice(prefix.length) || '/';
}
/** Localize internal page paths, preserving slash spelling, query and fragment. */
export function localePath(path: string, locale: Locale): string {
  if (!path.startsWith('/') || path.startsWith('//')) return path;
  const match = path.match(/^([^?#]*)(.*)$/)!;
  return `${localeInfo(locale).prefix}${sourcePath(match[1])}${match[2]}`;
}
export const PATHS_WITHOUT_LANGUAGE_TWINS = ['/contact/', '/_not-found/'] as const;
export function languageHref(pathname: string, locale: Locale): string {
  const path = sourcePath(pathname).replace(/\/?$/, '/');
  return localePath(PATHS_WITHOUT_LANGUAGE_TWINS.some(item => item === path) ? '/' : path, locale);
}
/** The part of the address that says which order is shown. Another language shows the same one. */
export function languageQuery(pathname: string, search: string): string {
  return ['/order/', '/withdraw/'].includes(sourcePath(pathname).replace(/\/?$/, '/')) ? search : '';
}
export function languageAlternates(path: string): Record<string, string> {
  return Object.fromEntries(localeConfig.map(locale => [locale.hreflang, localePath(path, locale.code)]));
}
