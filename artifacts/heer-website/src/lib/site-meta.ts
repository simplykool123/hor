/**
 * Site-wide constants used by the SEO layer (titles, descriptions,
 * structured data). Kept separate from runtime data so React components can
 * import without async wiring; values that depend on company_settings are
 * fetched at runtime by the Layout JSON-LD block.
 */

export const SITE_NAME = "House of Remedies by HEER";
export const SITE_TAGLINE = "Authentic Vastu, Crystal & Feng Shui Remedies";
export const SITE_DESCRIPTION =
  "Shop authentic Vastu remedies, healing crystals, pyramids, feng shui products, yantras and dowsing tools. Expert-curated by Prachi Fulfagar — Vastu Expert, Palmist & Astrologer. Pan-India shipping.";
export const SITE_KEYWORDS = [
  "vastu remedies",
  "healing crystals",
  "crystal bracelets",
  "feng shui products",
  "vastu yantras",
  "copper pyramid",
  "dowsing pendulum",
  "vastu pyramid",
  "house of remedies",
  "prachi fulfagar",
];

/** Canonical origin in production. window.location is used at runtime when available. */
export const SITE_ORIGIN = "https://houseofremediesbyheer.com";

/** Default OG image — served from /public. */
export const OG_IMAGE_PATH = "/opengraph.jpg";

export const SOCIAL = {
  instagram: "https://www.instagram.com/houseofremediesbyheer/",
  facebook: "https://www.facebook.com/houseofremediesbyheer/",
  whatsapp: "https://wa.me/918275267680",
};

/**
 * Public business profile used for the site-wide LocalBusiness JSON-LD.
 * This data is already public (Contact page, social profiles, ERP), so we
 * embed it as a static fallback so structured data ALWAYS renders — even
 * when the anonymous Supabase client can't read company_settings (RLS) or
 * the fetch hasn't resolved yet. Runtime company_settings, when available,
 * overrides these values.
 */
export const BUSINESS_PROFILE = {
  legalName: "Prachi Fulfagar",
  email: "prachifulfagar.fulfagar@gmail.com",
  phone: "+91 82752 67680",
  address1: "Flat No - 202, 2nd Floor, VN Pledge",
  address2: "Gangapur Rd, opp. Tulja Bhavani Mandir",
  city: "Nashik",
  state: "Maharashtra",
  pincode: "422013",
  country: "IN",
};

/** Short brand suffix used when the full SITE_NAME would push the title past the
 *  ~60 char SERP truncation point. "HEER" is the established short brand. */
const SHORT_BRAND = "HEER";

/**
 * Compose a final <title> tag. We follow the "Page · Site" convention used
 * by Shopify's Shrine theme (visible on plusvalueindia.com). The site/brand
 * marker is ALWAYS appended (full name when there's room, short brand when
 * tight) so every page is identifiable in tabs and SERPs.
 */
export function pageTitle(pageTitle?: string | null): string {
  if (!pageTitle || !pageTitle.trim()) return `${SITE_NAME} — ${SITE_TAGLINE}`;
  const head = pageTitle.trim();
  const full = `${head} · ${SITE_NAME}`;
  if (full.length <= 65) return full;
  return `${head} · ${SHORT_BRAND}`;
}

/** Trim a description to safe meta length (~160 chars) without breaking words. */
export function clampDescription(text: string | null | undefined, fallback = SITE_DESCRIPTION): string {
  const src = (text ?? "").trim() || fallback;
  if (src.length <= 160) return src;
  const cut = src.slice(0, 157);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 100 ? cut.slice(0, lastSpace) : cut).replace(/[.,;:\-]+$/, "") + "…";
}
