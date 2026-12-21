import { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Delivery & Returns',
  alternates: {
    canonical: '/delivery-returns/',
    languages: { en: '/delivery-returns/', 'zh-CN': '/zh/delivery-returns/' },
  },
  description:
    'Shipping, delivery, returns and the 14-day right of withdrawal for eMotres electric motors.',
};

export default function DeliveryReturnsPage() {
  return (
    <main className="bg-surface-primary min-h-screen">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h1 className="text-4xl font-extrabold text-text-primary mb-2">Delivery &amp; Returns</h1>
        <p className="text-sm text-text-secondary mb-10">Last updated: December 2026</p>

        <div className="prose prose-sm max-w-none space-y-8 text-text-secondary leading-relaxed">

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">Delivery</h2>

            <h3 className="font-semibold text-text-primary mb-2">Lead time</h3>
            <p>
              All eMotres motors are <strong className="text-text-primary">assembled to order</strong> in Ljubljana, Slovenia.
              Nothing sits on a shelf. The lead time for each motor is stated on its product page and in your cart
              before you order — around <strong className="text-text-primary">1.5 to 2 months</strong> for the catalogue
              motors. We confirm the expected dispatch date in your order confirmation.
            </p>

            <h3 className="font-semibold text-text-primary mb-2 mt-5">Shipping carriers</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong className="text-text-primary">Within the EU:</strong> typically 2–5 business days after dispatch</li>
              <li><strong className="text-text-primary">Outside the EU:</strong> express courier, typically 3–7 business days after dispatch</li>
            </ul>

            <h3 className="font-semibold text-text-primary mb-2 mt-5">Shipping costs</h3>
            <p>
              Carriage depends on the weight, the size of the parcel and the destination. For the motors sold in the
              shop, the exact price is quoted in the checkout before you order, and it appears on your order as a
              separate line. For custom motors it comes with the quotation.
            </p>

            <h3 className="font-semibold text-text-primary mb-2 mt-5">Customs and import duties</h3>
            <p>
              For deliveries outside the EU, import duties, taxes and customs clearance fees are
              the <strong className="text-text-primary">buyer&apos;s responsibility</strong>. We are not able to estimate these charges
              in advance — please check with your local customs authority.
            </p>

            <h3 className="font-semibold text-text-primary mb-2 mt-5">Tracking</h3>
            <p>
              A tracking number will be emailed to you as soon as your order is dispatched.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">
              Returns and the right of withdrawal
            </h2>
            <p>
              What applies to you depends on who you bought as and what you bought. The three cases below are
              different, and we would rather say so plainly than give one answer that is wrong for two of them.
            </p>

            <h3 className="font-semibold text-text-primary mb-2 mt-5">
              1. You bought a catalogue motor from the shop, as a consumer
            </h3>
            <p>
              You have <strong className="text-text-primary">14 days to withdraw from the contract</strong>, counted from
              the day you (or someone you nominated, other than the carrier) physically receive the motor. You do not
              have to give a reason, and you do not have to justify your decision.
            </p>
            <p className="mt-3">
              That the motor is assembled after you order it does{' '}
              <strong className="text-text-primary">not</strong> take this right away. The exception in Slovenian law
              is for goods made to your own precise instructions and adapted to your personal needs — a catalogue
              motor with a fixed specification is neither, so the right applies to everything sold in this shop.
            </p>
            <ul className="list-disc pl-5 space-y-1 mt-3">
              <li>
                <strong className="text-text-primary">Telling us:</strong> use the{' '}
                <Link href="/withdraw/" className="text-brand hover:underline">withdrawal page</Link> — it records the
                notice and sends you a written acknowledgement immediately. The statutory model form is on the same
                page. Any other clear statement works just as well: an e-mail to{' '}
                <a href="mailto:sales@emotres.com" className="text-brand hover:underline">sales@emotres.com</a> is
                enough, and the date you send it is what counts.
              </li>
              <li>
                <strong className="text-text-primary">Sending the motor back:</strong> within 14 days of telling us.
                You pay the direct cost of return carriage.
              </li>
              <li>
                <strong className="text-text-primary">Your refund:</strong> within 14 days of your notice, by the same
                means you paid with. We may hold it until the motor is back with us, or until you show us you have
                sent it.
              </li>
              <li>
                <strong className="text-text-primary">Delivery:</strong> refunded at our standard rate. If you chose a
                faster service than the standard one, the difference is not refunded.
              </li>
              <li>
                <strong className="text-text-primary">Handling:</strong> you may unpack and examine the motor as you
                would in a shop. If it loses value because it was handled beyond that — run under load, mounted,
                modified — we may deduct that loss from the refund.
              </li>
            </ul>
            <p className="mt-3">
              This is Articles 134 to 143 of the Slovenian Consumer Protection Act (ZVPot-1), which implements
              Directive 2011/83/EU. Nothing on this page limits those rights; where we have written something that
              conflicts with them, the law wins.
            </p>

            <h3 className="font-semibold text-text-primary mb-2 mt-5">
              2. You bought as a business
            </h3>
            <p>
              The 14-day right of withdrawal is a consumer right and does not apply to business purchases. You can
              still ask us to cancel — use the same{' '}
              <Link href="/withdraw/" className="text-brand hover:underline">page</Link>, and we will answer
              personally. In practice we stop anything that has not yet gone into production, and we will tell you
              honestly what a later cancellation costs rather than quoting a flat penalty.
            </p>

            <h3 className="font-semibold text-text-primary mb-2 mt-5">
              3. A motor built to your own specification
            </h3>
            <p>
              A motor we design and wind to your requirements is made to your precise instructions and adapted to your
              needs, so the right of withdrawal does not apply to it (ZVPot-1, Article 135). This is the case for
              development projects and custom windings — not for anything you can add to the cart on this site. The
              terms for those orders are in the quotation and the contract, agreed before production starts.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">Faulty or damaged goods</h2>
            <p>
              Separately from any of the above, and for consumers and businesses alike: if a motor arrives damaged or
              fails within the <strong className="text-text-primary">1-year warranty period</strong>, tell us as soon
              as you can:
            </p>
            <ul className="list-disc pl-5 space-y-1 mt-2">
              <li>Email <a href="mailto:sales@emotres.com" className="text-brand hover:underline">sales@emotres.com</a> with your order number</li>
              <li>Attach photos or video of the defect</li>
              <li>Describe the failure mode and operating conditions</li>
            </ul>
            <p className="mt-3">
              We arrange collection or replacement at no cost to you for verified warranty claims. Consumers also have
              the statutory remedies for goods that do not conform to the contract, which last two years and are not
              affected by our warranty.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">Questions?</h2>
            <p>
              If you have any questions about delivery or returns, please{' '}
              <Link href="/contact-us" className="text-brand hover:underline">contact us</Link> or
              check our <Link href="/faq" className="text-brand hover:underline">FAQ page</Link>.
            </p>
          </section>

        </div>
      </div>
    </main>
  );
}
