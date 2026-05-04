import { Layout } from "@/components/layout/Layout";

const LAST_UPDATED = "1 May 2025";

export default function PrivacyPolicyPage() {
  return (
    <Layout>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="mb-10">
          <p className="font-accent text-heer-terra text-xs uppercase tracking-widest mb-2">Legal</p>
          <h1 className="font-heading text-4xl text-heer-text mb-3">Privacy Policy</h1>
          <p className="font-body text-sm text-heer-muted">Last updated: {LAST_UPDATED}</p>
        </div>

        <div className="prose prose-stone max-w-none font-body text-heer-muted leading-relaxed space-y-8">

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">1. Who We Are</h2>
            <p>
              House of Remedies by HEER ("we", "us", "our") is an online retail brand selling authentic Vastu remedies, astro products, and healing items. We are operated by HEER and are based in Pune, Maharashtra, India. Our website is <strong>houseofremedies.in</strong>.
            </p>
            <p className="mt-2">
              For any privacy-related queries, contact us at: <a href="mailto:hello@houseofremedies.in" className="text-heer-terra hover:underline">hello@houseofremedies.in</a>
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">2. Information We Collect</h2>
            <p>We collect the following types of information:</p>
            <ul className="list-disc pl-5 mt-2 space-y-1">
              <li><strong>Account information:</strong> Name, email address, phone number, city, and GST number (for B2B customers) when you register.</li>
              <li><strong>Order information:</strong> Shipping address, order details, and payment transaction references.</li>
              <li><strong>Inquiry data:</strong> Name, phone, email, and message when you submit a product inquiry or contact form.</li>
              <li><strong>Usage data:</strong> Pages visited, browser type, device type, and approximate location (via IP address), collected automatically for analytics.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">3. How We Use Your Information</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>To process and fulfil your orders</li>
              <li>To respond to your inquiries and provide customer support</li>
              <li>To send order updates and delivery notifications</li>
              <li>To send occasional promotional offers (only with your consent)</li>
              <li>To improve our website and product catalogue</li>
              <li>To comply with legal and regulatory obligations</li>
            </ul>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">4. Data Sharing</h2>
            <p>We do not sell your personal data. We may share it with:</p>
            <ul className="list-disc pl-5 mt-2 space-y-1">
              <li><strong>Logistics partners</strong> — to deliver your orders (name, address, phone only)</li>
              <li><strong>Payment processors</strong> — to process transactions securely (Razorpay / UPI partners)</li>
              <li><strong>Technology providers</strong> — our hosting and database providers (Supabase, Vercel) under strict data processing agreements</li>
              <li><strong>Legal authorities</strong> — if required by law, court order, or government authority</li>
            </ul>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">5. Data Storage & Security</h2>
            <p>
              Your data is stored securely on Supabase servers with encryption at rest and in transit. We implement industry-standard security measures. However, no method of transmission over the internet is 100% secure.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">6. Cookies</h2>
            <p>
              We use essential cookies to keep you logged in and remember your session. We may also use analytics cookies (e.g., Google Analytics) to understand how visitors use the site. You can disable cookies in your browser settings; some site features may not work as expected if you do.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">7. Your Rights</h2>
            <p>Under the Information Technology Act, 2000 and applicable data protection frameworks, you have the right to:</p>
            <ul className="list-disc pl-5 mt-2 space-y-1">
              <li>Access the personal data we hold about you</li>
              <li>Request correction of inaccurate information</li>
              <li>Request deletion of your account and associated data</li>
              <li>Opt out of marketing communications at any time</li>
            </ul>
            <p className="mt-2">To exercise any of these rights, email us at <a href="mailto:hello@houseofremedies.in" className="text-heer-terra hover:underline">hello@houseofremedies.in</a>.</p>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">8. Children's Privacy</h2>
            <p>Our website is not directed to children under the age of 18. We do not knowingly collect personal data from minors.</p>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">9. Changes to This Policy</h2>
            <p>We may update this Privacy Policy from time to time. Changes will be posted on this page with an updated date. Continued use of the site after changes constitutes acceptance.</p>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">10. Contact</h2>
            <p>
              For any privacy concerns: <a href="mailto:hello@houseofremedies.in" className="text-heer-terra hover:underline">hello@houseofremedies.in</a> or call <a href="tel:+918275267680" className="text-heer-terra hover:underline">+91 82752 67680</a>.
            </p>
          </section>

        </div>
      </div>
    </Layout>
  );
}
