import { useState } from "react";
import { Phone, Mail, MapPin, Clock, MessageCircle, Send } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Layout } from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

export default function ContactPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", email: "", message: "" });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name || !form.phone) {
      toast({ title: "Please fill in your name and phone number.", variant: "destructive" });
      return;
    }
    setLoading(true);
    const { error } = await supabase.from("inquiry_leads").insert({
      name: form.name,
      phone: form.phone,
      email: form.email || null,
      message: form.message || null,
      source: "contact_page",
      status: "new",
    });
    setLoading(false);
    if (error) {
      toast({ title: "Something went wrong. Please try WhatsApp instead.", variant: "destructive" });
    } else {
      toast({ title: "Message sent!", description: "We'll get back to you within 24 hours." });
      setForm({ name: "", phone: "", email: "", message: "" });
    }
  }

  return (
    <Layout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14">

        {/* Header */}
        <div className="text-center mb-12">
          <p className="font-accent text-heer-terra text-xs uppercase tracking-widest mb-2">Get in Touch</p>
          <h1 className="font-heading text-4xl md:text-5xl text-heer-text mb-4">Contact Us</h1>
          <p className="font-body text-heer-muted text-base max-w-xl mx-auto">
            Have a question about a product, need Vastu guidance, or want to place a bulk order? We're here to help.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-10 lg:gap-16">

          {/* Contact Info */}
          <div className="space-y-8">
            <div>
              <h2 className="font-heading text-2xl text-heer-text mb-6">Reach Us Directly</h2>
              <ul className="space-y-5">
                <li className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-heer-stone rounded-xl flex items-center justify-center shrink-0">
                    <Phone className="w-5 h-5 text-heer-terra" />
                  </div>
                  <div>
                    <p className="font-accent text-xs text-heer-muted uppercase tracking-wider mb-0.5">Phone / WhatsApp</p>
                    <a href="tel:+918275267680" className="font-body text-heer-text hover:text-heer-terra transition-colors text-base">
                      +91 82752 67680
                    </a>
                  </div>
                </li>
                <li className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-heer-stone rounded-xl flex items-center justify-center shrink-0">
                    <Mail className="w-5 h-5 text-heer-terra" />
                  </div>
                  <div>
                    <p className="font-accent text-xs text-heer-muted uppercase tracking-wider mb-0.5">Email</p>
                    <a href="mailto:hello@houseofremedies.in" className="font-body text-heer-text hover:text-heer-terra transition-colors text-base">
                      hello@houseofremedies.in
                    </a>
                  </div>
                </li>
                <li className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-heer-stone rounded-xl flex items-center justify-center shrink-0">
                    <MapPin className="w-5 h-5 text-heer-terra" />
                  </div>
                  <div>
                    <p className="font-accent text-xs text-heer-muted uppercase tracking-wider mb-0.5">Location</p>
                    <p className="font-body text-heer-text text-base">Pune, Maharashtra, India</p>
                  </div>
                </li>
                <li className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-heer-stone rounded-xl flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5 text-heer-terra" />
                  </div>
                  <div>
                    <p className="font-accent text-xs text-heer-muted uppercase tracking-wider mb-0.5">Business Hours</p>
                    <p className="font-body text-heer-text text-base">Mon – Sat, 10:00 AM – 7:00 PM IST</p>
                  </div>
                </li>
              </ul>
            </div>

            {/* WhatsApp CTA */}
            <div className="bg-heer-stone/60 border border-heer-sand rounded-2xl p-6">
              <p className="font-heading text-lg text-heer-text mb-2">Prefer to chat?</p>
              <p className="font-body text-sm text-heer-muted mb-4">
                For the fastest response, message us directly on WhatsApp. We typically reply within a few minutes.
              </p>
              <a
                href="https://wa.me/918275267680?text=Hi!%20I%20have%20a%20question%20about%20House%20of%20Remedies."
                target="_blank"
                rel="noopener noreferrer"
                data-testid="link-whatsapp-contact"
              >
                <Button variant="whatsapp" className="gap-2 w-full sm:w-auto">
                  <MessageCircle className="w-4 h-4" />
                  Chat on WhatsApp
                </Button>
              </a>
            </div>
          </div>

          {/* Contact Form */}
          <div className="bg-white border border-heer-sand rounded-2xl p-6 sm:p-8">
            <h2 className="font-heading text-2xl text-heer-text mb-6">Send Us a Message</h2>
            <form onSubmit={handleSubmit} className="space-y-4" data-testid="form-contact">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="contact-name">Full Name *</Label>
                  <Input
                    id="contact-name"
                    placeholder="Your name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                    data-testid="input-contact-name"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contact-phone">Phone Number *</Label>
                  <Input
                    id="contact-phone"
                    placeholder="+91 98765 43210"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    required
                    data-testid="input-contact-phone"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contact-email">Email Address</Label>
                <Input
                  id="contact-email"
                  type="email"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  data-testid="input-contact-email"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contact-message">Message</Label>
                <textarea
                  id="contact-message"
                  placeholder="Tell us what you're looking for or ask your question..."
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  rows={5}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-body ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 resize-none"
                  data-testid="textarea-contact-message"
                />
              </div>
              <Button
                type="submit"
                disabled={loading}
                className="w-full gap-2"
                data-testid="button-contact-submit"
              >
                <Send className="w-4 h-4" />
                {loading ? "Sending..." : "Send Message"}
              </Button>
            </form>
          </div>

        </div>
      </div>
    </Layout>
  );
}
