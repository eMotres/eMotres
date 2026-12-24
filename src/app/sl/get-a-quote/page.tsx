import { languageAlternates } from '@/i18n/locales';
import React from 'react';
import QuoteForm from '@/components/QuoteForm';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Pridobite ponudbo za elektromotorje po meri",
  alternates: {
    canonical: '/sl/get-a-quote/',
    languages: languageAlternates('/get-a-quote/'),
  },
  description: "Zahtevajte ponudbo za elektromotor po meri. Navedite zahteve glede trajne moči, RPM, napetosti, hlajenja in drugih lastnosti, mi pa bomo izračunali okvirne stroške.",
};

const GetAQuotePage = () => {
  return (
    <main>
      <div className="bg-surface-page py-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto">
            <h1 className="text-4xl font-extrabold text-center mb-4">Pridobite ponudbo</h1>
            <p className="text-center text-lg text-gray-600 dark:text-text-secondary mb-12">Niste našli ustreznega motorja in potrebujete motor po meri, izdelan po vaših specifikacijah? Izpolnite ta obrazec in izračunali vam bomo okvirne stroške.</p>
            <QuoteForm locale="sl" />
          </div>
        </div>
      </div>    </main>
  );
};

export default GetAQuotePage;
