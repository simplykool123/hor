import { useEffect, useState } from "react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { MobileTabBar } from "./MobileTabBar";
import { WhatsAppButton } from "@/components/shared/WhatsAppButton";
import { supabase } from "@/lib/supabase";
import { SITE_NAME, SITE_DESCRIPTION, SITE_ORIGIN, OG_IMAGE_PATH, SOCIAL, BUSINESS_PROFILE } from "@/lib/site-meta";

interface LayoutProps {
  children: React.ReactNode;
  hideFooter?: boolean;
}

interface CompanySettings {
  name: string | null;
  email: string | null;
  phone: string | null;
  alt_phone: string | null;
  address1: string | null;
  address2: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
}

/**
 * Module-level cache for the company_settings fetch. Without this, every
 * route change remounts <Layout/> and re-fires the supabase query, which is
 * wasteful since the data is effectively static for the whole session.
 */
let companySettingsPromise: Promise<CompanySettings | null> | null = null;
function loadCompanySettings(): Promise<CompanySettings | null> {
  if (companySettingsPromise) return companySettingsPromise;
  companySettingsPromise = (async () => {
    const { data } = await supabase
      .from("company_settings")
      .select("name, email, phone, alt_phone, address1, address2, city, state, pincode")
      .limit(1)
      .maybeSingle();
    if (!data) return null;
    const c = data as CompanySettings;
    return {
      ...c,
      name: c.name?.trim() ?? null,
      email: c.email?.trim() ?? null,
      phone: c.phone?.trim() ?? null,
      city: c.city?.trim() ?? null,
      state: c.state?.trim() ?? null,
      pincode: c.pincode?.trim() ?? null,
      address1: c.address1?.trim() ?? null,
      address2: c.address2?.trim() ?? null,
    };
  })();
  return companySettingsPromise;
}

/**
 * Site-wide JSON-LD blocks (Organization + LocalBusiness + WebSite with
 * SearchAction). Injected once at the root via the Layout so every page
 * inherits them automatically. Mirrors the SchemaPlus output observed on
 * plusvalueindia.com but pulled from our own company_settings table so
 * Prachi's address, phone and email stay in sync without code changes.
 */
function SiteJsonLd() {
  // Static defaults from BUSINESS_PROFILE guarantee LocalBusiness JSON-LD
  // always renders, even before the async Supabase fetch resolves OR when
  // the anon client is RLS-blocked from reading company_settings.
  const [settings, setSettings] = useState<CompanySettings>({
    name:     BUSINESS_PROFILE.legalName,
    email:    BUSINESS_PROFILE.email,
    phone:    BUSINESS_PROFILE.phone,
    alt_phone: null,
    address1: BUSINESS_PROFILE.address1,
    address2: BUSINESS_PROFILE.address2,
    city:     BUSINESS_PROFILE.city,
    state:    BUSINESS_PROFILE.state,
    pincode:  BUSINESS_PROFILE.pincode,
  });

  useEffect(() => {
    let cancelled = false;
    loadCompanySettings().then((c) => { if (!cancelled && c) setSettings(c); });
    return () => { cancelled = true; };
  }, []);

  const origin = typeof window !== "undefined" ? window.location.origin : SITE_ORIGIN;
  const logoUrl = `${origin}/favicon.svg`;
  const ogImageUrl = `${origin}${OG_IMAGE_PATH}`;

  // Build the address block conditionally — JSON-LD validators reject empty
  // string fields, so we only emit what's actually populated.
  const street = [settings.address1, settings.address2].filter(Boolean).join(", ");
  const phone = settings.phone ?? settings.alt_phone ?? null;
  const email = settings.email ?? null;

  const organization = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${origin}#organization`,
    name: SITE_NAME,
    legalName: settings.name ?? BUSINESS_PROFILE.legalName,
    url: origin,
    logo: { "@type": "ImageObject", url: logoUrl },
    image: ogImageUrl,
    description: SITE_DESCRIPTION,
    ...(email ? { email } : {}),
    ...(phone ? { telephone: phone } : {}),
    sameAs: [SOCIAL.instagram, SOCIAL.facebook],
  };

  const website = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${origin}#website`,
    name: SITE_NAME,
    url: origin,
    publisher: { "@id": `${origin}#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${origin}/products?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };

  const localBusiness = {
    "@context": "https://schema.org",
    "@type": ["Store", "HomeGoodsStore"],
    "@id": `${origin}#localbusiness`,
    name: SITE_NAME,
    alternateName: settings.name ?? BUSINESS_PROFILE.legalName,
    description: SITE_DESCRIPTION,
    url: origin,
    image: ogImageUrl,
    ...(email ? { email } : {}),
    ...(phone ? { telephone: phone } : {}),
    address: {
      "@type": "PostalAddress",
      ...(street ? { streetAddress: street } : {}),
      ...(settings.city ? { addressLocality: settings.city } : {}),
      ...(settings.state ? { addressRegion: settings.state } : {}),
      ...(settings.pincode ? { postalCode: settings.pincode } : {}),
      addressCountry: BUSINESS_PROFILE.country,
    },
    priceRange: "₹₹",
    openingHoursSpecification: [
      { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"], opens: "10:00", closes: "19:00" },
    ],
  };

  // Render JSON-LD as plain React script tags rather than going through
  // react-helmet-async. Helmet's script merging is flaky when multiple
  // <Helmet> instances are mounted simultaneously (one in Layout + one in
  // every page-level <Seo>) and the site-wide blocks were silently dropped.
  // JSON-LD is valid in <body> per Google's structured-data guidelines, so
  // mounting these directly is correct and far more reliable.
  return (
    <>
      <script type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organization) }} />
      <script type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(website) }} />
      <script type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusiness) }} />
    </>
  );
}

export function Layout({ children, hideFooter = false }: LayoutProps) {
  return (
    <div className="min-h-screen bg-heer-cream flex flex-col">
      <SiteJsonLd />
      <Navbar />
      {/* Bottom padding on mobile reserves space for the fixed
          MobileTabBar (h-14 + iOS safe-area inset) so the last row of
          page content isn't hidden behind it. Desktop is untouched. */}
      <main className="flex-1 pb-[calc(56px+env(safe-area-inset-bottom))] md:pb-0">{children}</main>
      {!hideFooter && <Footer />}
      <MobileTabBar />
      <WhatsAppButton />
    </div>
  );
}
