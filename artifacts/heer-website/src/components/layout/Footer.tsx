import { Link } from "react-router-dom";
import { Phone, Mail, MapPin, Instagram, Facebook } from "lucide-react";

export function Footer() {
  return (
    <footer className="bg-heer-text text-white mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">

          {/* Brand */}
          <div className="sm:col-span-2 lg:col-span-1">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 bg-heer-terra rounded-full flex items-center justify-center">
                <span className="text-white font-heading font-bold text-sm">H</span>
              </div>
              <div>
                <p className="font-heading font-semibold text-base">House of Remedies</p>
                <p className="font-accent text-heer-gold text-[10px] uppercase tracking-widest">by HEER</p>
              </div>
            </div>
            <p className="font-body text-gray-400 text-sm leading-relaxed mb-4">
              Premium Vastu remedies crafted with intention. Restore energy, harmony and ease to every corner of your home.
            </p>
            <div className="flex items-center gap-3">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-heer-terra transition-colors"
                aria-label="Instagram"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href="https://facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-heer-terra transition-colors"
                aria-label="Facebook"
              >
                <Facebook className="w-4 h-4" />
              </a>
              <a
                href="https://wa.me/918275267680"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-green-600 transition-colors"
                aria-label="WhatsApp"
              >
                <Phone className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Explore */}
          <div>
            <h4 className="font-heading text-base font-semibold mb-4">Explore</h4>
            <ul className="space-y-2.5">
              {[
                { label: "Home", to: "/" },
                { label: "All Products", to: "/products" },
                { label: "Vastu Guide", to: "/vastu-guide" },
                { label: "Contact Us", to: "/contact" },
                { label: "My Account", to: "/account" },
              ].map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="font-body text-sm text-gray-400 hover:text-heer-gold transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Policies */}
          <div>
            <h4 className="font-heading text-base font-semibold mb-4">Policies</h4>
            <ul className="space-y-2.5">
              {[
                { label: "Privacy Policy", to: "/privacy-policy" },
                { label: "Terms & Conditions", to: "/terms" },
                { label: "Refund & Return Policy", to: "/refund-policy" },
                { label: "Shipping Policy", to: "/shipping-policy" },
              ].map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="font-body text-sm text-gray-400 hover:text-heer-gold transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="font-heading text-base font-semibold mb-4">Contact Us</h4>
            <ul className="space-y-3">
              <li className="flex items-center gap-2.5 font-body text-sm text-gray-400">
                <Phone className="w-4 h-4 text-heer-gold shrink-0" />
                <a href="tel:+918275267680" className="hover:text-heer-gold transition-colors">+91 82752 67680</a>
              </li>
              <li className="flex items-center gap-2.5 font-body text-sm text-gray-400">
                <Mail className="w-4 h-4 text-heer-gold shrink-0" />
                <a href="mailto:hello@houseofremedies.in" className="hover:text-heer-gold transition-colors">hello@houseofremedies.in</a>
              </li>
              <li className="flex items-start gap-2.5 font-body text-sm text-gray-400">
                <MapPin className="w-4 h-4 text-heer-gold shrink-0 mt-0.5" />
                <span>Pune, Maharashtra, India</span>
              </li>
            </ul>
          </div>

        </div>

        <div className="border-t border-white/10 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="font-body text-xs text-gray-500">
            © {new Date().getFullYear()} House of Remedies by HEER. All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            <Link to="/privacy-policy" className="font-body text-xs text-gray-500 hover:text-gray-300 transition-colors">Privacy</Link>
            <Link to="/terms" className="font-body text-xs text-gray-500 hover:text-gray-300 transition-colors">Terms</Link>
            <Link to="/refund-policy" className="font-body text-xs text-gray-500 hover:text-gray-300 transition-colors">Refunds</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
