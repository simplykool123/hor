import { Phone, MessageCircle, Sparkles } from "lucide-react";

export default function MaintenancePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-heer-cream via-heer-stone/30 to-heer-cream-alt flex items-center justify-center px-4 py-12 relative overflow-hidden">
      {/* Decorative background mandala */}
      <div className="absolute -top-24 -right-24 w-96 h-96 opacity-10 pointer-events-none">
        <svg viewBox="0 0 300 300" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="150" cy="150" r="140" stroke="#C05C32" strokeWidth="0.7" strokeDasharray="4 7" />
          <circle cx="150" cy="150" r="110" stroke="#B8835A" strokeWidth="0.5" />
          <circle cx="150" cy="150" r="80" stroke="#C05C32" strokeWidth="0.5" strokeDasharray="2 5" />
          <circle cx="150" cy="150" r="50" stroke="#B8835A" strokeWidth="0.5" />
          <circle cx="150" cy="150" r="22" stroke="#C05C32" strokeWidth="0.8" />
        </svg>
      </div>
      <div className="absolute -bottom-24 -left-24 w-96 h-96 opacity-10 pointer-events-none rotate-180">
        <svg viewBox="0 0 300 300" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="150" cy="150" r="140" stroke="#C05C32" strokeWidth="0.7" strokeDasharray="4 7" />
          <circle cx="150" cy="150" r="110" stroke="#B8835A" strokeWidth="0.5" />
          <circle cx="150" cy="150" r="80" stroke="#C05C32" strokeWidth="0.5" strokeDasharray="2 5" />
        </svg>
      </div>

      <div className="max-w-md w-full text-center relative" data-testid="page-maintenance">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-heer-terra rounded-full mb-6 shadow-lg shadow-orange-500/20">
          <Sparkles className="w-7 h-7 text-white" />
        </div>

        <p className="font-accent text-heer-gold text-[10px] uppercase tracking-[0.22em] mb-2 font-medium">
          House of Remedies by HEER
        </p>
        <h1 className="font-heading text-3xl md:text-4xl text-heer-text mb-3 leading-tight">
          We'll be back soon
        </h1>
        <p className="font-body text-heer-muted text-base leading-relaxed mb-8">
          Our website is taking a short pause for some careful refreshing.
          In the meantime, our team is just a message away — reach out for
          remedies, guidance, or any question you have.
        </p>

        <div className="bg-white border border-heer-sand rounded-2xl p-5 shadow-sm space-y-3">
          <a
            href="https://wa.me/918275267680?text=Hi!%20I%20have%20a%20question%20about%20House%20of%20Remedies."
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full bg-[#25D366] hover:bg-[#20bd5a] text-white font-accent text-sm font-medium py-3 rounded-lg transition-colors shadow-md shadow-green-500/20"
            data-testid="link-maintenance-whatsapp"
          >
            <MessageCircle className="w-4 h-4" />
            Chat on WhatsApp
          </a>
          <a
            href="tel:+918275267680"
            className="flex items-center justify-center gap-2 w-full border border-heer-terra/30 text-heer-terra hover:bg-heer-terra/5 font-accent text-sm font-medium py-3 rounded-lg transition-colors"
            data-testid="link-maintenance-call"
          >
            <Phone className="w-4 h-4" />
            +91 82752 67680
          </a>
        </div>

        <p className="font-body text-xs text-heer-muted/70 mt-6">
          Thank you for your patience.
        </p>
      </div>
    </div>
  );
}
