import { languageAlternates } from '@/i18n/locales';
import { Metadata } from 'next';
import CookieSettingsButton from '@/components/CookieSettingsButton';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  alternates: {
    canonical: '/privacy-policy/',
    languages: languageAlternates('/privacy-policy/'),
  },
  description: 'Privacy Policy of MOTRES D.O.O. — how we collect, use and protect your personal data in accordance with GDPR.',
};

export default function PrivacyPolicyPage() {
  return (
    <main className="bg-surface-primary min-h-screen">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h1 className="text-4xl font-extrabold text-text-primary mb-2">Privacy Policy</h1>
        <p className="text-sm text-text-secondary mb-10">Last updated: December 2026</p>

        <div className="prose prose-sm max-w-none space-y-8 text-text-secondary leading-relaxed">

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">1. Who is responsible</h2>
            <p>
              <strong className="text-text-primary">MOTRES d.o.o.</strong>, Kotnikova ulica 34, 1000 Ljubljana, Slovenia (EU), is the controller of your personal data.<br />
              Registration No.: 7255691000 · VAT: SI22399933<br />
              Email: <a href="mailto:sales@emotres.com" className="text-brand hover:underline">sales@emotres.com</a>
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">2. What we process, why, and for how long</h2>
            <ul className="list-disc pl-5 space-y-2 mt-2">
              <li><strong className="text-text-primary">Contact and quote forms.</strong> We store your name, email address, subject, message, the form and its language, the time, your IP address, your browser and device type (user agent) and the page you came from. We use your message to answer you: if you ask for steps towards a contract with you, on the basis of Art. 6(1)(b) GDPR; for other enquiries, also those for a company, on the basis of our legitimate interest in answering them (Art. 6(1)(f)). We use the technical data to prevent abuse of the forms, which is also our legitimate interest. We keep an enquiry, including our email copy, for no longer than 3 years after our last contact about it, unless we need it longer to meet a legal obligation or to deal with a legal claim.</li>
              <li><strong className="text-text-primary">Orders and invoices.</strong> If you order from us: the data needed to fulfil the order and to invoice it, which the contract and tax law require. Legal basis: the contract (Art. 6(1)(b)) and our legal obligations (Art. 6(1)(c)). We keep invoices for 10 years after the end of the year they belong to, as Slovenian tax law requires.</li>
              <li><strong className="text-text-primary">Server logs.</strong> Your IP address, the time and the page requested. We use them to run the site and protect it against attacks. Legal basis: legitimate interest (Art. 6(1)(f)). The logs of the web server are kept for 14 days. The technical log of the form service can also contain IP addresses; it is overwritten when it reaches its size limit, normally within a year.</li>
              <li><strong className="text-text-primary">Google Analytics and Google Ads.</strong> Only if you agree. See section 3.</li>
            </ul>
            <p className="mt-3">
              You can read this site without filling in a form and without accepting Google Analytics or Google Ads. The technical connection data in the server logs is processed in every case. The forms are voluntary; without your name, email address and message we cannot answer you.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">3. Cookies, Google Analytics and Google Ads</h2>
            <p>
              When you first visit, we ask whether we may use two Google services. Until you agree, their scripts are not loaded and they set no cookies. You can agree to one, both or neither. The site works the same either way.
            </p>
            <ul className="list-disc pl-5 space-y-2 mt-2">
              <li><strong className="text-text-primary">Google Analytics</strong> shows us which pages are visited. It uses the cookies <code>_ga</code>, which tells browsers apart, and <code>_ga_6BEVZ36QEB</code>, which keeps the state of a visit. They last up to 2 years and can be renewed when you come back; your browser may delete them sooner. Google receives the pages you visit, your approximate location, and data about your browser and device. The data of single events is kept in our account for 14 months at most. Summary reports without single visitors are kept longer.</li>
              <li><strong className="text-text-primary">Google Ads</strong> shows us whether somebody who came from one of our ads sent an enquiry. It uses cookies beginning with <code>_gcl_</code>, for example <code>_gcl_au</code> and, after a click on an ad, <code>_gcl_aw</code>, and may use cookies beginning with <code>_gac_</code>. They last up to 90 days. It can also keep an entry <code>_gcl_ls</code> in your browser’s local storage, which stays until you withdraw your consent here or clear the storage. Google then also keeps the measurement on its own servers under its own rules. We do not use it to show you personalised ads.</li>
            </ul>
            <p className="mt-3">
              Legal basis: your consent (Art. 6(1)(a) GDPR and Article 225 of the Slovenian Electronic Communications Act, ZEKom-2). You can withdraw it for either service at any time: <CookieSettingsButton />. We then stop using that service here and delete what it stored under our site’s address. This does not delete what Google has already received or cookies on Google’s own domains. Withdrawing does not affect the lawfulness of what was done on the basis of your consent before.
            </p>
            <p className="mt-3">
              To remember your choice, the site keeps one entry in your browser’s local storage, <code>emotres.consent.v1</code>, with your answer and its time. After a year we ask again.
            </p>
            <p className="mt-3">
              The contact page has a link to Google Maps. Nothing is loaded from it on our site. If you follow the link, Google’s own privacy policy applies.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">4. Who receives your data</h2>
            <p>
              We do not sell or rent your data. The following receive it where needed:
            </p>
            <ul className="list-disc pl-5 space-y-2 mt-2">
              <li>Hetzner Online GmbH, Germany: the server that this site and its forms run on</li>
              <li>Google Ireland Limited: our email and, if you agree, Google Analytics, both on our behalf. For Google Ads, if you agree, Google is responsible for its own processing</li>
              <li>For enquiries sent from the Chinese pages: also our partner in China, who helps us to answer in Chinese</li>
              <li>Courier companies: name, address and contact details for a delivery</li>
              <li>Our accountants and legal advisers, who are bound to confidentiality, and public authorities where the law requires it</li>
            </ul>
            <p className="mt-3">
              Google may process data outside the European Economic Area, including in the United States. For Google LLC the adequacy decision of the European Commission on the EU–US Data Privacy Framework applies; where it does not, Google’s terms include the Commission’s standard contractual clauses. <a href="https://policies.google.com/privacy/frameworks" target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">Google’s transfer frameworks</a>. For China there is no adequacy decision. We pass an enquiry from the Chinese pages on only in order to answer the request you made in it (Art. 49(1)(b) GDPR).
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">5. Your rights</h2>
            <p>
              You can ask us for access to your data, for its correction, erasure or restriction, and for a copy in a machine-readable format. You can withdraw any consent at any time.
            </p>
            <p className="mt-3">
              <strong className="text-text-primary">Right to object: you can object at any time, on grounds relating to your situation, to processing based on our legitimate interest.</strong>
            </p>
            <p className="mt-3">
              Write to <a href="mailto:sales@emotres.com" className="text-brand hover:underline">sales@emotres.com</a>. We answer within one month. You can also complain to the Slovenian Information Commissioner (<a href="https://www.ip-rs.si" target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">ip-rs.si</a>) or to the data protection authority where you live.
            </p>
            <p className="mt-3">
              We make no decisions with legal or similarly significant effects on you by automated means alone, including profiling. Automatic checks only filter spam and limit how often a form can be sent.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">6. Security</h2>
            <p>
              The connection to this site is encrypted, and only people who need your data for their work have access to it.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">7. Changes</h2>
            <p>
              If we change how we process data, we update this page and the date at the top. If a change needs your consent, we ask you again.
            </p>
          </section>

        </div>
      </div>
    </main>
  );
}
