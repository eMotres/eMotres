import type { Metadata } from 'next';
import { languageAlternates } from '@/i18n/locales';
export const metadata: Metadata = { title: 'Splošni pogoji', description: 'Slovensko besedilo splošnih pogojev posodabljamo.', robots: { index: false, follow: true }, alternates: { canonical: '/sl/terms-conditions/', languages: languageAlternates('/terms-conditions/') } };
export default function TermsPage() { return <main className="mx-auto max-w-3xl px-4 py-16"><h1 className="text-3xl font-bold mb-6">Splošni pogoji</h1><p>Slovensko besedilo splošnih pogojev trenutno posodabljamo.</p></main>; }
