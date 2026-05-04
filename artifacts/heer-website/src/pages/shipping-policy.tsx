import { Layout } from "@/components/layout/Layout";
import { Link } from "react-router-dom";
import { Package, Truck, MapPin, Clock } from "lucide-react";

const LAST_UPDATED = "1 May 2025";

export default function ShippingPolicyPage() {
  return (
    <Layout>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="mb-10">
          <p className="font-accent text-heer-terra text-xs uppercase tracking-widest mb-2">Legal</p>
          <h1 className="font-heading text-4xl text-heer-text mb-3">Shipping Policy</h1>
          <p className="font-body text-sm text-heer-muted">Last updated: {LAST_UPDATED}</p>
        </div>

        {/* Summary cards */}
        <div className="grid sm:grid-cols-2 gap-4 mb-10">
          {[
            { icon: Truck, title: "Standard Delivery", desc: "3–7 business days across India" },
            { icon: Package, title: "Secure Packaging", desc: "All items carefully bubble-wrapped" },
            { icon: MapPin, title: "Pan-India Shipping", desc: "We ship to all serviceable PIN codes" },
            { icon: Clock, title: "Order Processing", desc: "Orders dispatched within 1–2 business days" },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="flex items-start gap-3 bg-heer-stone/50 border border-heer-sand rounded-xl p-4">
              <div className="w-9 h-9 bg-heer-cream border border-heer-sand rounded-lg flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4 text-heer-terra" />
              </div>
              <div>
                <p className="font-accent text-sm font-semibold text-heer-text">{title}</p>
                <p className="font-body text-xs text-heer-muted mt-0.5">{desc}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="prose prose-stone max-w-none font-body text-heer-muted leading-relaxed space-y-8">

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">1. Processing Time</h2>
            <p>
              Orders are typically processed and dispatched within <strong>1–2 business days</strong> of payment confirmation. Orders placed on Sundays or public holidays will be processed the next business day.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">2. Delivery Timeframes</h2>
            <div className="overflow-x-auto mt-3">
              <table className="w-full text-sm border-collapse border border-heer-sand rounded-lg overflow-hidden">
                <thead>
                  <tr className="bg-heer-stone text-heer-text">
                    <th className="text-left px-4 py-2.5 font-accent font-semibold text-xs uppercase tracking-wider">Zone</th>
                    <th className="text-left px-4 py-2.5 font-accent font-semibold text-xs uppercase tracking-wider">Estimated Delivery</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["Pune & nearby (Maharashtra)", "1–3 business days"],
                    ["Metro cities (Mumbai, Delhi, Bangalore, etc.)", "2–4 business days"],
                    ["Rest of India", "3–7 business days"],
                    ["Remote / Tier-3 locations", "5–10 business days"],
                  ].map(([zone, time]) => (
                    <tr key={zone} className="border-t border-heer-sand">
                      <td className="px-4 py-2.5">{zone}</td>
                      <td className="px-4 py-2.5 font-medium text-heer-text">{time}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs mt-2">
              Delivery timelines are estimates and may vary due to courier delays, natural events, or peak season.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">3. Shipping Charges</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>Free shipping</strong> on orders above ₹999.</li>
              <li>A flat shipping fee of <strong>₹60–₹100</strong> applies to orders below ₹999, depending on weight and location.</li>
              <li>Actual shipping charges are shown at checkout before payment.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">4. Courier Partners</h2>
            <p>
              We ship via trusted courier partners including Delhivery, Blue Dart, DTDC, and India Post. The carrier is assigned based on your PIN code and the nature of the product.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">5. Tracking Your Order</h2>
            <p>
              A tracking number will be sent to your registered email or WhatsApp number once your order is dispatched. You can track your shipment on the courier partner's website or contact us for an update.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">6. Packaging</h2>
            <p>
              All products are carefully bubble-wrapped and packed in sturdy boxes to ensure they arrive safely. Fragile items like yantras and stone products receive additional protective packaging.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">7. Damaged in Transit</h2>
            <p>
              If your order arrives damaged, please take photos/video of the packaging and product immediately and contact us within 48 hours. We will arrange a replacement or refund as per our <Link to="/refund-policy" className="text-heer-terra hover:underline">Refund Policy</Link>.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">8. International Shipping</h2>
            <p>
              At this time, we only ship within India. International shipping is not available yet. Please follow us for updates.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl text-heer-text mb-3">9. Questions?</h2>
            <p>
              Contact us at <a href="mailto:hello@houseofremedies.in" className="text-heer-terra hover:underline">hello@houseofremedies.in</a> or <Link to="/contact" className="text-heer-terra hover:underline">visit our Contact page</Link>.
            </p>
          </section>

        </div>
      </div>
    </Layout>
  );
}
