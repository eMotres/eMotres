'use client';

import { useEffect } from 'react';

/**
 * The root layout renders <html lang="en"> for the whole app. ops/html-lang.mjs
 * corrects the files of the /zh pages after the build; this corrects the
 * document when a visitor changes the language without loading a new one.
 */
export default function ZhLang() {
  useEffect(() => {
    document.documentElement.lang = 'zh-CN';
    return () => {
      document.documentElement.lang = 'en';
    };
  }, []);
  return null;
}
