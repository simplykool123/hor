import { Layout } from "@/components/layout/Layout";

const LAST_UPDATED = "1 May 2025";

export default function TermsPage() {
  return (
    <Layout>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="mb-10">
          <p className="font-accent text-heer-terra text-xs uppercase tracking-widest mb-2">Legal</p>
          <h1 className="font-heading text-4xl text-heer-text mb-3">Terms & Conditions</h1>
          <p className="font-body text-sm text-heer-muted">Last updated: {LAST_UPDATED}</p>
        </div>

        <div className="prose prose-stone max-w-none font-body text-heer-muted leading-relaxed space-y-8">

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">1. Acceptance of Terms</h2>
            <p>
              By accessing or using the House of Remedies by HEER website ("Site"), you agree to be bound by these Terms & Conditions. If you do not agree, please do not use this Site. These terms apply to all visitors, registered users, and customers.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">2. Products & Descriptions</h2>
            <p>
              We take great care in accurately describing our products. However, product images are for illustrative purposes only. Natural materials such as crystals, stones, and metals may vary slightly in colour, texture, and size from the images shown. Such variations are not considered defects.
            </p>
            <p className="mt-2">
              All prices are listed in Indian Rupees (INR) and are inclusive of GST unless stated otherwise. Prices are subject to change without prior notice.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">3. Orders & Payment</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Orders are confirmed only upon successful payment or written confirmation for B2B orders.</li>
              <li>We reserve the right to cancel or refuse any order at our discretion, with a full refund if payment was received.</li>
              <li>Payment methods: UPI, Net Banking, Credit/Debit Cards, and B2B invoicing (for approved accounts).</li>
              <li>COD (Cash on Delivery) may be available for select PIN codes.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">4. Vastu & Spiritual Guidance Disclaimer</h2>
            <p>
              The Vastu guidance, product descriptions, and directional recommendations provided on this Site are based on traditional Vastu Shastra principles and are for informational and educational purposes only. They do not constitute professional advice.
            </p>
            <p className="mt-2">
              Results from Vastu remedies may vary and are not guaranteed. We are not responsible for outcomes arising from the placement or use of our products.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">5. Intellectual Property</h2>
            <p>
              All content on this Site — including text, images, logos, product descriptions, and design — is the intellectual property of House of Remedies by HEER. You may not reproduce, distribute, or use any content without prior written permission.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">6. User Accounts</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>You are responsible for maintaining the confidentiality of your account credentials.</li>
              <li>You must provide accurate and up-to-date information during registration.</li>
              <li>We reserve the right to suspend or terminate accounts that violate these terms.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">7. Limitation of Liability</h2>
            <p>
              To the fullest extent permitted by law, House of Remedies by HEER shall not be liable for any indirect, incidental, or consequential damages arising from the use of our products or website. Our total liability shall not exceed the amount paid for the specific order in question.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">8. Governing Law</h2>
            <p>
              These Terms are governed by the laws of India. Any disputes shall be subject to the exclusive jurisdiction of the courts in Pune, Maharashtra.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">9. Contact</h2>
            <p>
              For questions about these Terms: <a href="mailto:hello@houseofremedies.in" className="text-heer-terra hover:underline">hello@houseofremedies.in</a>
            </p>
          </section>

        </div>
      </div>
    </Layout>
  );
}
