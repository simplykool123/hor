import { Layout } from "@/components/layout/Layout";
import { Link } from "react-router-dom";

const LAST_UPDATED = "1 May 2025";

export default function RefundPolicyPage() {
  return (
    <Layout>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="mb-10">
          <p className="font-accent text-heer-terra text-xs uppercase tracking-widest mb-2">Legal</p>
          <h1 className="font-heading text-4xl text-heer-text mb-3">Refund & Return Policy</h1>
          <p className="font-body text-sm text-heer-muted">Last updated: {LAST_UPDATED}</p>
        </div>

        <div className="prose prose-stone max-w-none font-body text-heer-muted leading-relaxed space-y-8">

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">Our Commitment</h2>
            <p>
              We stand behind the quality of every product we sell. If something arrives damaged, defective, or is not as described, we will make it right. Please read the conditions below carefully.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">1. Eligibility for Returns</h2>
            <p>A return request is accepted if:</p>
            <ul className="list-disc pl-5 mt-2 space-y-1">
              <li>The product arrives damaged or broken</li>
              <li>The product is significantly different from the description or image on the Site</li>
              <li>The wrong product was delivered</li>
              <li>The return is requested within <strong>7 days</strong> of delivery</li>
            </ul>
            <p className="mt-3 font-medium text-heer-text">Returns are NOT accepted if:</p>
            <ul className="list-disc pl-5 mt-2 space-y-1">
              <li>The product has been used, altered, or damaged after delivery</li>
              <li>The request is made after 7 days from delivery</li>
              <li>The product is a custom or made-to-order item</li>
              <li>Natural material variations in colour, pattern, or texture (these are not defects)</li>
            </ul>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">2. How to Raise a Return Request</h2>
            <ol className="list-decimal pl-5 space-y-2">
              <li>Email us at <a href="mailto:hello@houseofremedies.in" className="text-heer-terra hover:underline">hello@houseofremedies.in</a> or WhatsApp <a href="https://wa.me/918275267680" target="_blank" rel="noopener noreferrer" className="text-heer-terra hover:underline">+91 82752 67680</a> within 7 days of delivery.</li>
              <li>Share your order ID, a brief description of the issue, and clear photos/video of the product and packaging.</li>
              <li>Our team will review and respond within 2 business days.</li>
              <li>If approved, we will arrange a reverse pickup or ask you to self-ship (we reimburse shipping for our errors).</li>
            </ol>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">3. Refunds</h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>Refunds are processed within <strong>5–7 business days</strong> of receiving and inspecting the returned product.</li>
              <li>Refunds are credited to the original payment method (card, UPI, bank account).</li>
              <li>For COD orders, refunds are processed via bank transfer — please share your account details.</li>
              <li>Shipping charges are non-refundable unless the return is due to our error.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">4. Exchanges</h2>
            <p>
              We offer exchanges for damaged or wrong items subject to stock availability. If the replacement is unavailable, a full refund will be issued.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">5. Cancellations</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Orders can be cancelled within <strong>24 hours</strong> of placing them, before dispatch.</li>
              <li>Once dispatched, cancellations are not possible — please follow the return process after delivery.</li>
              <li>To cancel, contact us immediately via WhatsApp or email with your order ID.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">6. Questions?</h2>
            <p>
              Contact us via the <Link to="/contact" className="text-heer-terra hover:underline">Contact Us</Link> page or reach us on WhatsApp at <a href="https://wa.me/918275267680" target="_blank" rel="noopener noreferrer" className="text-heer-terra hover:underline">+91 82752 67680</a>.
            </p>
          </section>

        </div>
      </div>
    </Layout>
  );
}
