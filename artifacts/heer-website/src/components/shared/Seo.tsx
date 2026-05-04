import { Helmet } from "react-helmet-async";
import {
  SITE_NAME,
  SITE_DESCRIPTION,
  SITE_ORIGIN,
  OG_IMAGE_PATH,
  pageTitle,
  clampDescription,
} from "@/lib/site-meta";

interface SeoProps {
  /** Page-specific title — the site name is appended automatically. */
  title?: string | null;
  /** Page-specific description (≤ 160 chars recommended). */
  description?: string | null;
  /** Optional canonical URL — defaults to current location. */
  canonical?: string | null;
  /** Optional OG/Twitter image URL — falls back to site OG image. */
  image?: string | null;
  /** og:type — "website" for most pages, "product" for PDP. */
  type?: "website" | "product" | "article";
  /** Optional comma-separated keywords list. */
  keywords?: string[] | null;
  /** Robots directive — defaults to index,follow. Use "noindex" on auth pages. */
  robots?: string;
  /** Extra JSON-LD blocks to inject (Product, BreadcrumbList, FAQ, etc.). */
  jsonLd?: object | object[];
}

/**
 * Canonical + meta + Open Graph + Twitter card + structured data.
 * Mirrors the SEO block from plusvalueindia.com (Shopify Shrine theme +
 * SchemaPlus app) but powered by react-helmet-async on a SPA.
 *
 * Mount this near the top of every page component. Multiple <Seo /> on the
 * same page is safe — Helmet de-duplicates by tag/attribute.
 */
export function Seo({
  title,
  description,
  canonical,
  image,
  type = "website",
  keywords,
  robots = "index,follow,max-image-preview:large,max-snippet:-1",
  jsonLd,
}: SeoProps) {
  const fullTitle = pageTitle(title);
  const fullDesc = clampDescription(description, SITE_DESCRIPTION);
  // Resolve canonical against current origin if a relative path was passed.
  // When no `canonical` prop is given, fall back to pathname WITHOUT the
  // query string — this is intentional: arbitrary filter combos shouldn't
  // become canonical pages. Pages that DO want a faceted canonical (e.g.
  // /products?category=Crystals) pass the full path explicitly via the
  // `canonical` prop.
  const origin = typeof window !== "undefined" ? window.location.origin : SITE_ORIGIN;
  const path = typeof window !== "undefined" ? window.location.pathname : "/";
  const canonicalUrl =
    canonical && /^https?:\/\//.test(canonical)
      ? canonical
      : `${origin}${canonical ?? path}`;
  const imageUrl = image && /^https?:\/\//.test(image)
    ? image
    : `${origin}${image ?? OG_IMAGE_PATH}`;

  const blocks = jsonLd ? (Array.isArray(jsonLd) ? jsonLd : [jsonLd]) : [];

  return (
    <Helmet prioritizeSeoTags>
      <title>{fullTitle}</title>
      <meta name="description" content={fullDesc} />
      {keywords && keywords.length > 0 && (
        <meta name="keywords" content={keywords.join(", ")} />
      )}
      <meta name="robots" content={robots} />
      <link rel="canonical" href={canonicalUrl} />

      {/* Open Graph */}
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:type" content={type} />
      <meta property="og:title" content={title ? title.trim() : SITE_NAME} />
      <meta property="og:description" content={fullDesc} />
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:image" content={imageUrl} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:locale" content="en_IN" />

      {/* Twitter card */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title ? title.trim() : SITE_NAME} />
      <meta name="twitter:description" content={fullDesc} />
      <meta name="twitter:image" content={imageUrl} />

      {/* JSON-LD structured data */}
      {blocks.map((block, i) => (
        <script key={i} type="application/ld+json">
          {JSON.stringify(block)}
        </script>
      ))}
    </Helmet>
  );
}
