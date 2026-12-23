'use client';

import { useEffect, useState } from 'react';

import type { Locale } from '@/i18n/dictionaries';
import { DOCUMENTS_API, documentHref, readDocuments, type MotorDocument } from '@/lib/documents';

const t = {
  en: { heading: 'Documents', revision: 'Revision',
    kinds: { manual: 'Instructions and safety', declaration: 'Declaration of conformity', datasheet: 'Data sheet' } },
  sl: { heading: 'Dokumenti', revision: 'Izdaja',
    kinds: { manual: 'Navodila in varnost', declaration: 'Izjava o skladnosti', datasheet: 'Podatkovni list' } },
  zh: { heading: '文件下载', revision: '版本',
    kinds: { manual: '使用与安全说明', declaration: '符合性声明', datasheet: '数据手册' } },
} as const;

/**
 * The customer documents of one motor, read from its production record.
 *
 * The files live in one place only, the application, where an admin marks what
 * customers may see. Nothing is copied here: a new approved version there is
 * the new version on this page. With nothing to show, the block is not there.
 */
export default function MotorDocuments({ sku, locale = 'en' }: { sku: string; locale?: Locale }) {
  const [documents, setDocuments] = useState<MotorDocument[]>([]);

  useEffect(() => {
    if (!DOCUMENTS_API) return;
    let cancelled = false;
    fetch(`${DOCUMENTS_API}/list?motor=${encodeURIComponent(sku)}`, {
      headers: { Accept: 'application/json' },
    })
      .then(res => (res.ok ? res.json() : null))
      .then(answer => {
        if (!cancelled) setDocuments(readDocuments(answer));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [sku]);

  if (documents.length === 0) return null;
  const s = t[locale];

  return (
    <div className="mb-8">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-text-secondary mb-4">{s.heading}</h2>
      <ul className="rounded-xl border border-surface-tertiary divide-y divide-surface-tertiary">
        {documents.map(d => (
          <li key={d.id}>
            <a
              href={documentHref(d.id)}
              target="_blank"
              rel="noopener"
              className="flex items-center justify-between gap-4 px-5 py-3 text-sm hover:bg-surface-secondary transition-colors"
            >
              <span className="font-semibold text-brand">{d.title[locale] || s.kinds[d.kind]}</span>
              <span className="text-text-secondary whitespace-nowrap">
                {d.revision && `${s.revision} ${d.revision} · `}PDF
                {d.bytes > 0 && ` · ${Math.max(1, Math.round(d.bytes / 1024))} KB`}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
