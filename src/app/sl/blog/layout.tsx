import type { Metadata } from 'next';
import { languageAlternates } from '@/i18n/locales';
export const metadata: Metadata = { title: 'Tehnični blog', description: 'Tehnični članki o elektromotorjih, ki jih izdelujemo.', alternates: { canonical: '/sl/blog/', languages: languageAlternates('/blog/') } };
export default function BlogLayout({ children }: { children: React.ReactNode }) { return children; }
