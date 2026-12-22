import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localeConfig, localeFromPathname, localePath, languageHref, languageAlternates } from '../i18n/locales.ts';
import { catalogPrices, formatEur } from './pricing.ts';

test('locale paths recognize whole prefixes and preserve query/fragment and slash spelling', () => {
  assert.equal(localeFromPathname('/sl/shop/'), 'sl');
  assert.equal(localeFromPathname('/zh'), 'zh');
  assert.equal(localeFromPathname('/slovenia/'), 'en');
  assert.equal(localePath('/shop/ciano-40-12', 'zh'), '/zh/shop/ciano-40-12');
  assert.equal(localePath('/zh/order/?ref=abc#details', 'sl'), '/sl/order/?ref=abc#details');
  assert.equal(localePath('/sl/shop/', 'en'), '/shop/');
  assert.equal(localePath('https://example.com/a', 'sl'), 'https://example.com/a');
  assert.equal(localePath('//example.com/a', 'sl'), '//example.com/a');
});

test('chooser retains page twins and sends legacy aliases and 404 to each locale home', () => {
  for (const locale of localeConfig) {
    assert.equal(languageHref('/sl/shop/ciano-40-12/', locale.code), `${locale.prefix}/shop/ciano-40-12/`);
    assert.equal(languageHref('/contact', locale.code), `${locale.prefix}/`);
    assert.equal(languageHref('/zh/_not-found/', locale.code), `${locale.prefix}/`);
  }
  assert.deepEqual(languageAlternates('/sl/faq/'), { sl: '/sl/faq/', en: '/faq/', 'zh-CN': '/zh/faq/' });
});

test('Slovenian EUR display changes punctuation, never arithmetic or English/Chinese prices', () => {
  const sl = catalogPrices(100, 'sl');
  const en = catalogPrices(100);
  assert.equal(sl.netCents, en.netCents);
  assert.equal(sl.grossCents, en.grossCents);
  assert.equal(sl.gross.replace(/\s/g, ' '), '122,00 €');
  assert.equal(sl.net.replace(/\s/g, ' '), '100,00 €');
  assert.equal(formatEur(-150, 'sl').replace(/\s/g, ' '), '−1,50 €');
  assert.equal(formatEur(12200, 'en'), '€122.00');
  assert.equal(formatEur(12200, 'zh'), '€122.00');
});
