import { languageAlternates } from '@/i18n/locales';
import React from 'react';
import FaqItem from '@/components/FaqItem';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Pogosta vprašanja — elektromotorji za drone in letalstvo",
  alternates: {
    canonical: '/sl/faq/',
    languages: languageAlternates('/faq/'),
  },
  description: "Odgovori na pogosta vprašanja o naših elektromotorjih AeroStator Core™ — proizvodnja, plačilo, dostava, garancija, tehnologija, zasnova po meri in dobavni roki.",
};

const faqs = [
  {
    question: "Kako lahko izvedem plačilo?",
    answer: "Z bančnim nakazilom. Pošljemo vam predračun z našimi bančnimi podatki, vi ga plačate, račun pa izdamo po plačilu. Motorje v naši trgovini naročite prek spleta, način plačila pa izberete ob zaključku nakupa.",
  },
  {
    question: "Kako poteka dostava?",
    answer: "Pošiljke znotraj EU dostavlja GLS, pošiljke zunaj EU pa DHL.",
  },
  {
    question: "Kakšno garancijo ponujate?",
    answer: "Za vse naše motorje ponujamo 1-letno garancijo.",
  },
  {
    question: "Zakaj imajo vaši motorji višji izkoristek kot drugi?",
    answer: "Vsi naši motorji temeljijo na patentirani arhitekturi AeroStator Core™ — tangencialno magnetenje, navitja iz pravokotne bakrene žice in neposredno hlajenje statorja skupaj zagotavljajo najvišjo gostoto navora in izkoristek v svojem razredu.",
  },
  {
    question: "Kako se vaši motorji primerjajo z motorji z aksialnim magnetnim pretokom?",
    answer: "Pri enaki masi in vrednosti KV motorji AeroStator Core ponujajo višjo gostoto navora, višji izkoristek in nižjo ceno kot obstoječi motorji z aksialnim magnetnim pretokom.",
  },
  {
    question: "Kateri krmilnik priporočate za svoje motorje?",
    answer: "Priporočamo krmilnike z vektorskim vodenjem (FOC), saj imajo višji izkoristek kot krmilniki BLDC s trapezno komutacijo.",
  },
  {
    question: "Katere senzorje položaja uporabljate?",
    answer: "Zračno hlajeni motorji delujejo brez senzorjev, tekočinsko hlajeni motorji pa uporabljajo magnetne dajalnike položaja.",
  },
  {
    question: "Ali lahko razvijete motor po meri?",
    answer: "Da — razvijamo motorje po meri od 0,5 kW do 1 MW, optimizirane za visoko gostoto navora ali moči, s hladilnim sistemom, napetostjo in tokom, prilagojenimi vašim zahtevam.",
  },
  {
    question: "Kako dolgo traja izpolnitev naročila?",
    answer: "Proizvodnja traja od 1,3 do 3 mesecev, odvisno od motorja in naročene količine.",
  },
];

const FaqPage = () => {
  return (
    <main className="min-h-screen bg-surface-primary">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-16 max-w-3xl">
        <header className="text-center mb-12">
          <span className="text-xs font-semibold uppercase tracking-widest text-brand bg-blue-50 px-3 py-1 rounded-full">
            
            Pogosta vprašanja
          </span>
          <h1 className="text-4xl md:text-5xl font-extrabold text-text-primary mt-4 mb-4">
            
            Pogosta vprašanja
          </h1>
          <p className="text-lg text-text-secondary">
            
            Plačilo, dobavni roki, garancija, tehnologija in zasnova po meri.
          </p>
        </header>
        <div>
          {faqs.map((faq, index) => (
            <FaqItem key={index} {...faq} />
          ))}
        </div>
      </div>
    </main>
  );
};

export default FaqPage;
