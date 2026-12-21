'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

// Paths that have no counterpart in the other language. Update this list
// whenever a page is added without a twin.
//
// '/_not-found/' is not a page of ours: on the 404 response Next reports it as
// the pathname instead of the address the visitor actually typed. Without it
// here, someone who mistypes an English address and then asks for Chinese is
// sent to /zh/_not-found/ and meets a second 404.
export const PATHS_WITHOUT_LANGUAGE_TWINS = ['/contact/', '/_not-found/'] as const;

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
