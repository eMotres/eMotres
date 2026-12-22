import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { localePath, type Locale } from '@/i18n/locales';
import { fillTerms } from '@/lib/terms';

/** **bold**, *italic* and [text](/path/): all that these texts use. */
function inline(text: string, locale: Locale): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/).map((part, i) => {
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (link) return <Link key={i} href={localePath(link[2], locale)} className="text-brand hover:underline">{link[1]}</Link>;
    if (part.startsWith('**')) return <strong key={i} className="text-text-primary">{part.slice(2, -2)}</strong>;
    if (part.startsWith('*')) return <em key={i}>{part.slice(1, -1)}</em>;
    return part;
  });
}

/** Rendered while the site is built, so the page is complete without JavaScript. */
export default function TextPage({ doc, locale }: { doc: 'terms' | 'delivery-returns' | 'withdraw'; locale: Locale }) {
  const markdown = fillTerms(
    readFileSync(path.join(process.cwd(), 'src/content', doc, `${locale}.md`), 'utf8'), locale);

  return (
    <main className="bg-surface-primary min-h-screen">
      <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-text-secondary leading-relaxed space-y-4">
        {markdown.trim().split(/\n{2,}/).map((block, i) => {
          const rows = block.split('\n');
          if (block.startsWith('# ')) return <h1 key={i} className="text-4xl font-extrabold text-text-primary">{block.slice(2)}</h1>;
          if (block.startsWith('## ')) return <h2 key={i} className="text-lg font-bold text-text-primary pt-6">{block.slice(3)}</h2>;
          if (block.startsWith('- ')) return <ul key={i} className="list-disc pl-6 space-y-2">{rows.map(r => <li key={r}>{inline(r.slice(2), locale)}</li>)}</ul>;
          if (/^1\. /.test(block)) return <ol key={i} className="list-decimal pl-6 space-y-2">{rows.map(r => <li key={r}>{inline(r.replace(/^\d+\. /, ''), locale)}</li>)}</ol>;
          return <p key={i}>{inline(block, locale)}</p>;
        })}
      </article>
    </main>
  );
}
