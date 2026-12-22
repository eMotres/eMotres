'use client';
import { useEffect } from 'react';
import { localeInfo } from '@/i18n/locales';
export default function SlLang() {
  useEffect(() => { document.documentElement.lang = localeInfo('sl').htmlLang;
    return () => { document.documentElement.lang = localeInfo('en').htmlLang; };
  }, []);
  return null;
}
