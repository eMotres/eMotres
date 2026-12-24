'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { languageHref, languageQuery, localeConfig, localeFromPathname, localeInfo } from '@/i18n/locales';
export { PATHS_WITHOUT_LANGUAGE_TWINS } from '@/i18n/locales';

export default function LanguageSwitcher({ className, onClick }: { className: string; onClick?: () => void }) {
  const pathname = usePathname() || '/';
  const current = localeInfo(localeFromPathname(pathname));
  const [open, setOpen] = useState(false);
  // Read once the list is open: the file of the page does not know its query.
  const query = open ? languageQuery(pathname, window.location.search) : '';
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const focusItem = (index: number) => {
    const items = list.current?.querySelectorAll('a');
    items?.[(index + items.length) % items.length]?.focus();
  };
  return (
    <div className="relative" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }} onKeyDown={event => {
      if (event.key === 'Escape') { setOpen(false); button.current?.focus(); }
    }}>
      <button ref={button} type="button" className={className} aria-expanded={open}
        aria-controls={id} onClick={() => setOpen(!open)} onKeyDown={event => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault(); setOpen(true);
            requestAnimationFrame(() => focusItem(event.key === 'ArrowUp' ? -1 : 0));
          }
        }}>
        <span lang={current.htmlLang}>{current.name}</span> <span aria-hidden="true">▾</span>
      </button>
      <ul ref={list} id={id} hidden={!open}
        className="absolute right-0 z-50 mt-2 min-w-36 rounded-lg border border-border bg-surface-primary p-1 shadow-lg"
        onKeyDown={event => {
          const items = Array.from(list.current?.querySelectorAll('a') ?? []);
          const index = items.indexOf(document.activeElement as HTMLAnchorElement);
          if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
            event.preventDefault();
            focusItem(event.key === 'Home' ? 0 : event.key === 'End' ? -1 : index + (event.key === 'ArrowDown' ? 1 : -1));
          }
        }}>
        {localeConfig.map(locale => {
          const href = languageHref(pathname, locale.code);
          const shared = {
            lang: locale.htmlLang,
            hrefLang: locale.htmlLang,
            'aria-current': current.code === locale.code ? 'page' as const : undefined,
            className: 'block rounded px-3 py-2 text-sm text-text-primary hover:bg-surface-secondary focus-visible:outline-2 focus-visible:outline-brand',
            onClick: () => { setOpen(false); onClick?.(); },
          };
          return (
            <li key={locale.code}>
              {/* The key of an order never enters an open document (gtag.ts): a plain link loads a new one. */}
              {query ? <a href={href + query} {...shared}>{locale.name}</a> : <Link href={href} {...shared}>{locale.name}</Link>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
