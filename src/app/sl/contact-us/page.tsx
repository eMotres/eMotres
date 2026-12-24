import { languageAlternates } from '@/i18n/locales';
import React from 'react';
import ContactForm from '@/components/ContactForm';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Kontakt",
  alternates: {
    canonical: '/sl/contact-us/',
    languages: languageAlternates('/contact-us/'),
  },
  description: "Obrnite se na eMotres z vprašanji o naših visokozmogljivih elektromotorjih. Poiščite naš naslov v Ljubljani v Sloveniji in nam pišite po e-pošti.",
};

const ContactPage = () => {
  return (
    <main>
      <div className="bg-surface-page py-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-4xl font-extrabold text-center mb-12">Stopite v stik z nami</h1>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
            <div>
              <h2 className="text-2xl font-bold mb-4">Imate vprašanje?</h2>
              <ContactForm locale="sl" />
            </div>
            <div>
              <div className="space-y-4">
                <div>
                  <h3 className="text-xl font-bold">Podatki o podjetju</h3>
                  <p>MOTRES d.o.o.</p>
                  <p>Matična št.: 7255691000</p>
                  <p>ID za DDV: SI22399933</p>
                </div>
                <div>
                  <h3 className="text-xl font-bold">Naslov:</h3>
                  <p>Kotnikova ulica 34, <br />1000 Ljubljana, <br />Slovenija</p>
                </div>
                <div>
                  <h3 className="text-xl font-bold">Kontaktirajte nas</h3>
                  <p><a href="mailto:sales@emotres.com" className="hover:text-brand transition-colors">sales@emotres.com</a></p>
                </div>
              </div>
              <div className="mt-8">
                <a
                  href="https://www.google.com/maps/search/?api=1&query=Kotnikova%2034%2C%20Ljubljana%201000%2C%20Slovenia"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block px-5 py-2.5 rounded-xl border border-brand text-sm font-semibold text-brand hover:bg-surface-secondary transition-colors"
                >
                  
                  Odprite v Google Zemljevidih
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>    </main>
  );
};

export default ContactPage;
