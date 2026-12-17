'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

// Update this list whenever a page is added without a twin in the other language.
export const PATHS_WITHOUT_LANGUAGE_TWINS = ['/contact/'] as const;

type LanguageSwitcherProps = {
  className: string;
  onClick?: () => void;
};

const withTrailingSlash = (path: string) => (path.endsWith('/') ? path : `${path}/`);

const LanguageSwitcher = ({ className, onClick }: LanguageSwitcherProps) => {
  const pathname = withTrailingSlash(usePathname() || '/');
  const isChinese = pathname === '/zh/' || pathname.startsWith('/zh/');
  const sourcePath = isChinese ? pathname.replace(/^\/zh/, '') || '/' : pathname;
  const hasTwin = !PATHS_WITHOUT_LANGUAGE_TWINS.includes(sourcePath as typeof PATHS_WITHOUT_LANGUAGE_TWINS[number]);
  const href = hasTwin
    ? isChinese
      ? sourcePath
      : `/zh${sourcePath}`
    : isChinese
      ? '/'
      : '/zh/';

  return (
    <Link href={href} onClick={onClick} className={className}>
      {isChinese ? 'English' : '中文'}
    </Link>
  );
};

export default LanguageSwitcher;
