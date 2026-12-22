import { Metadata } from 'next';
import CookieSettingsButton from '@/components/CookieSettingsButton';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  alternates: {
    canonical: '/privacy-policy/',
    languages: { en: '/privacy-policy/', 'zh-CN': '/zh/privacy-policy/' },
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
              <li><strong className="text-text-primary">Contact and quote forms.</strong> Your name, email address, message and anything else you enter, with the time, your IP address, browser type and the page you came from. We use this to answer you and to prevent abuse of the forms. Legal basis: steps before a contract that you asked for (Art. 6(1)(b) GDPR) and our legitimate interest in answering enquiries and keeping the forms secure (Art. 6(1)(f)). We keep it for up to 3 years after our last contact.</li>
              <li><strong className="text-text-primary">Orders and invoices.</strong> The data needed to fulfil your order and to invoice it. Legal basis: the contract (Art. 6(1)(b)) and our legal obligations (Art. 6(1)(c)). We keep invoices for 10 years, as Slovenian tax and accounting law requires.</li>
              <li><strong className="text-text-primary">Server logs.</strong> Your IP address, the time and the page requested. We use this to run the site and protect it against attacks. Legal basis: legitimate interest (Art. 6(1)(f)). Logs are deleted after about 14 days.</li>
              <li><strong className="text-text-primary">Google Analytics and Google Ads.</strong> Only if you agree. See section 3.</li>
            </ul>
            <p className="mt-3">
              You do not have to give us any data to read this site. Without a name and an email address we cannot answer a form.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">3. Cookies, Google Analytics and Google Ads</h2>
            <p>
              When you first visit, we ask whether we may use two Google services. Until you agree, their scripts are not loaded and they set no cookies. You can agree to one, both or neither. The site works the same either way.
            </p>
            <ul className="list-disc pl-5 space-y-2 mt-2">
              <li><strong className="text-text-primary">Google Analytics</strong> shows us which pages are visited. It sets the cookies <code>_ga</code> and <code>_ga_…</code>, which last up to 2 years. Google receives the pages you visit, your approximate location, and data about your browser and device. The records of single visits are kept for no longer than 14 months.</li>
              <li><strong className="text-text-primary">Google Ads</strong> shows us whether somebody who came from one of our ads sent an enquiry. It sets the cookie <code>_gcl_au</code> and, if you came from an ad, other cookies beginning with <code>_gcl_</code>. They last up to 90 days. We do not use it to show you personalised ads.</li>
            </ul>
            <p className="mt-3">
              Legal basis: your consent (Art. 6(1)(a) GDPR and Article 225 of the Slovenian Electronic Communications Act, ZEKom-2). You can withdraw it at any time: <CookieSettingsButton />. We then stop both services and delete their cookies from this site. What happened before that remains lawful.
            </p>
            <p className="mt-3">
              The site itself stores a few entries in your browser, not in cookies: your choice about these services (we ask again after a year) and, if you use the shop, your cart and the links to your orders. These are needed for functions you asked for.
            </p>
            <p className="mt-3">
              The map on the contact page is Google Maps. It loads only when you press the button, and Google then receives your IP address and may set cookies.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">4. Who receives your data</h2>
            <p>
              We do not sell or rent your data. These companies process it for us or receive it where needed:
            </p>
            <ul className="list-disc pl-5 space-y-2 mt-2">
              <li>Hetzner Online GmbH, Germany: the server this site runs on</li>
              <li>Google Ireland Limited: our email, and, if you agree, Analytics and Ads</li>
              <li>Courier companies: name, address and contact details for a delivery</li>
              <li>Our accountants and legal advisers, who are bound to confidentiality, and public authorities where the law requires it</li>
            </ul>
            <p className="mt-3">
              Google may also process data in the United States. Google LLC is certified under the EU–US Data Privacy Framework, which the European Commission has recognised as adequate protection. Details: <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">Google Privacy Policy</a>.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">5. Your rights</h2>
            <p>
              You can ask us for access to your data, for its correction, erasure or restriction, and for a copy in a machine-readable format. <strong className="text-text-primary">You can object at any time to processing based on our legitimate interest.</strong> You can withdraw any consent at any time.
            </p>
            <p className="mt-3">
              Write to <a href="mailto:sales@emotres.com" className="text-brand hover:underline">sales@emotres.com</a>. We answer within one month. You can also complain to the Slovenian Information Commissioner (<a href="https://www.ip-rs.si" target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">ip-rs.si</a>) or to the data protection authority where you live.
            </p>
            <p className="mt-3">
              We make no decisions about you by automated means alone.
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
