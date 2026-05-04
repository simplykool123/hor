import { useState, useEffect, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  MessageCircle,
  Phone,
  Package,
  CheckCircle,
  MapPin,
  Sparkles,
  Truck,
  Shield,
  Headphones,
  Heart,
  Share2,
  ChevronLeft,
  ChevronRight,
  ShoppingCart,
  Zap,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useShoppingMode } from "@/context/ShoppingModeContext";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { useToast } from "@/hooks/use-toast";
import { Layout } from "@/components/layout/Layout";
import { InquiryModal } from "@/components/shared/InquiryModal";
import { ImageLightbox } from "@/components/shared/ImageLightbox";
import { ProductCard } from "@/components/shared/ProductCard";
import { Seo } from "@/components/shared/Seo";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { SITE_NAME, clampDescription } from "@/lib/site-meta";
import { cn } from "@/lib/utils";

interface ProductImage {
  id: string;
  url: string;
  alt_text: string | null;
  sort_order: number;
  is_primary: boolean;
}

interface ProductVariant {
  id: string;
  name: string | null;
  sku: string | null;
  selling_price: number | null;
  stock_quantity: number | null;
  is_active: boolean;
}

interface ProductDetail {
  id: string;
  name: string;
  description: string | null;
  short_description: string | null;
  specs: Record<string, unknown> | null;
  tags: string[] | null;
  selling_price: number | null;
  stock_quantity: number | null;
  category: string | null;
  sub_category: string | null;
  unit: string | null;
  image_url: string | null;
  is_active: boolean;
  product_web_meta: {
    id: string;
    slug: string;
    tagline: string | null;
    vastu_direction: string[] | null;
    vastu_benefit: string[] | null;
    placement_note: string | null;
    where_to_use: string | null;
    expected_results: string | null;
    is_published: boolean;
  } | null;
}

interface ComboBundle {
  id: string;
  name: string;
  slug: string;
  short_description: string | null;
  image_url: string | null;
  bundle_price: number;
  mrp: number | null;
  product_bundle_items: { id: string }[] | null;
}

interface RelatedProduct {
  id: string;
  name: string;
  selling_price: number | null;
  category: string | null;
  sub_category: string | null;
  image_url: string | null;
  short_description: string | null;
  product_web_meta: { slug: string; tagline: string | null; vastu_direction: string[] | null } | null;
  product_images: { url: string; is_primary: boolean; sort_order: number }[] | null;
}

/**
 * Horizontal thumbnail strip with overlaid left/right scroll arrows that
 * appear only when there are more thumbnails than fit in the viewport
 * (or when the user has scrolled away from an edge). The native scrollbar
 * is hidden so the arrows are the obvious affordance.
 */
function ThumbnailRow({
  gallery,
  productName,
  activeIdx,
  onSelect,
}: {
  gallery: ProductImage[];
  productName: string;
  activeIdx: number;
  onSelect: (i: number) => void;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const updateArrows = () => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    updateArrows();
    const el = scrollerRef.current;
    if (!el) return;
    el.addEventListener("scroll", updateArrows, { passive: true });
    window.addEventListener("resize", updateArrows);
    return () => {
      el.removeEventListener("scroll", updateArrows);
      window.removeEventListener("resize", updateArrows);
    };
  }, [gallery.length]);

  // When the active image changes (e.g. via keyboard arrows), keep the
  // matching thumbnail visible.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const child = el.children[activeIdx] as HTMLElement | undefined;
    child?.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
  }, [activeIdx]);

  const scrollBy = (dir: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(160, el.clientWidth * 0.7), behavior: "smooth" });
  };

  return (
    <div className="relative mt-2">
      <div
        ref={scrollerRef}
        className="flex gap-2 overflow-x-auto pb-1 scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        data-testid="row-thumbnails"
      >
        {gallery.map((img, i) => (
          <button
            key={img.id}
            type="button"
            onClick={() => onSelect(i)}
            className={`shrink-0 w-20 sm:w-[22%] aspect-square bg-white rounded-xl border-2 overflow-hidden transition-all ${
              i === activeIdx
                ? "border-heer-terra"
                : "border-heer-sand opacity-60 hover:opacity-100"
            }`}
            aria-label={`View image ${i + 1}`}
            data-testid={`thumbnail-${i}`}
          >
            <img
              src={img.url}
              alt={img.alt_text ?? `${productName} image ${i + 1}`}
              className="w-full h-full object-cover"
            />
          </button>
        ))}
      </div>

      {canLeft && (
        <button
          type="button"
          onClick={() => scrollBy(-1)}
          aria-label="Scroll thumbnails left"
          data-testid="thumbnails-scroll-left"
          className="absolute left-1 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white border border-heer-sand shadow-md flex items-center justify-center text-heer-text hover:text-heer-terra hover:border-heer-terra/50 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      )}
      {canRight && (
        <button
          type="button"
          onClick={() => scrollBy(1)}
          aria-label="Scroll thumbnails right"
          data-testid="thumbnails-scroll-right"
          className="absolute right-1 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white border border-heer-sand shadow-md flex items-center justify-center text-heer-text hover:text-heer-terra hover:border-heer-terra/50 transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

function pickPrimaryImage(
  images: { url: string; is_primary: boolean; sort_order: number }[] | null | undefined,
  fallback: string | null,
): string | null {
  if (!images || images.length === 0) return fallback;
  const sorted = [...images].sort((a, b) => {
    if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
    return (a.sort_order ?? 0) - (b.sort_order ?? 0);
  });
  return sorted[0]?.url ?? fallback;
}

// Build the gallery: the product's main image_url is ALWAYS the first slide,
// then any additional product_images rows (sorted by sort_order ASC) follow.
// Duplicates of the main URL are removed from the additional set.
function buildGallery(
  mainUrl: string | null | undefined,
  images: ProductImage[],
): ProductImage[] {
  const additional = [...images].sort(
    (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0),
  );
  const main: ProductImage | null = mainUrl
    ? {
        id: "main",
        url: mainUrl,
        alt_text: null,
        sort_order: -1,
        is_primary: true,
      }
    : null;
  if (main) {
    return [main, ...additional.filter((img) => img.url !== mainUrl)];
  }
  return additional;
}

// Render `specs` as a flat list of key/value pairs. Accepts shallow string /
// number / boolean values; arrays are joined and nested objects are JSON-encoded.
function formatSpecValue(v: unknown): string {
  if (v === null || v === undefined) return "—";
  if (Array.isArray(v)) return v.map((x) => formatSpecValue(x)).join(", ");
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function humanizeSpecKey(k: string): string {
  return k
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { isShoppingMode } = useShoppingMode();
  const { profile } = useAuth();
  const { addItem, openCart } = useCart();
  const { has: isInWishlist, toggle: toggleWishlist } = useWishlist();
  const { toast } = useToast();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [gallery, setGallery] = useState<ProductImage[]>([]);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [related, setRelated] = useState<RelatedProduct[]>([]);
  const [combos, setCombos] = useState<ComboBundle[]>([]);
  const [b2bRate, setB2bRate] = useState<number | null>(null);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [zoomActive, setZoomActive] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [addedFlash, setAddedFlash] = useState(false);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const swipeHandledRef = useRef(false);

  const isB2B = profile?.category === "B2B";

  useEffect(() => {
    if (!slug) return;
    // Cancellation guard — if the user navigates between PDPs (or auth state
    // flips B2B mode) while a fetch is in flight, drop the stale results
    // instead of overwriting the new product's state.
    let cancelled = false;
    async function fetchCombosFor(productId: string) {
      // Find every active, in-window bundle that includes this product.
      const today = new Date().toISOString();
      const { data: linkRows } = await supabase
        .from("product_bundle_items")
        .select("bundle_id")
        .eq("product_id", productId);
      const bundleIds = Array.from(new Set((linkRows ?? []).map((r) => r.bundle_id))).filter(Boolean);
      if (bundleIds.length === 0) { setCombos([]); return; }
      const { data: bundleRows } = await supabase
        .from("product_bundles")
        .select("id, name, slug, short_description, image_url, bundle_price, mrp, valid_from, valid_to, sort_order, product_bundle_items(id)")
        .in("id", bundleIds)
        .eq("is_active", true)
        .eq("show_on_website", true)
        .order("sort_order", { ascending: true });
      const all = (bundleRows as unknown as (ComboBundle & { valid_from: string | null; valid_to: string | null })[]) ?? [];
      const visible = all.filter(
        (b) => (!b.valid_from || b.valid_from <= today) && (!b.valid_to || b.valid_to >= today),
      );
      if (!cancelled) setCombos(visible);
    }

    async function fetchProduct() {
      setLoading(true);
      setGallery([]);
      setActiveImageIdx(0);
      setCombos([]);
      setVariants([]);
      setSelectedVariantId(null);

      // Helper: hydrate active variants for a product. Sorted by price asc so
      // the smallest size shows first; selection defaults to first in-stock.
      async function hydrateVariants(productId: string) {
        const { data: vrows } = await supabase
          .from("product_variants")
          .select("id, name, sku, selling_price, stock_quantity, is_active")
          .eq("product_id", productId)
          .eq("is_active", true)
          .order("selling_price", { ascending: true, nullsFirst: false });
        const list = (vrows as ProductVariant[] | null) ?? [];
        setVariants(list);
        // Default to first in-stock; if all out of stock, fall back to the
        // first variant so the customer at least sees pricing.
        const firstInStock = list.find(
          (v) => typeof v.stock_quantity !== "number" || v.stock_quantity > 0,
        );
        setSelectedVariantId(firstInStock?.id ?? list[0]?.id ?? null);
      }

      // Use !inner so the join filters can apply to the embedded resource.
      // This means a product whose `show_on_website` flips to false will
      // immediately stop resolving by slug — visibility is enforced at the
      // query level, not just by a post-fetch check.
      const { data, error } = await supabase
        .from("product_web_meta")
        .select(`
          id, slug, tagline, vastu_direction, vastu_benefit,
          placement_note, where_to_use, expected_results, is_published,
          products!inner(id, name, description, short_description, specs, tags,
                         selling_price, stock_quantity, category, sub_category, unit, image_url, is_active, show_on_website)
        `)
        .eq("slug", slug!)
        .eq("products.is_active", true)
        .eq("products.show_on_website", true)
        .maybeSingle();

      // Helper: hydrate gallery images for a given product id.
      // Convention: product.image_url is ALWAYS the first slide; product_images
      // rows are the additional gallery images (sorted by sort_order ASC).
      async function hydrateGallery(productId: string, mainUrl: string | null) {
        const { data: imgs } = await supabase
          .from("product_images")
          .select("id, url, alt_text, sort_order, is_primary")
          .eq("product_id", productId)
          .order("sort_order", { ascending: true });
        const rows = (imgs as ProductImage[] | null) ?? [];
        setGallery(buildGallery(mainUrl, rows));
      }

      if (error || !data) {
        const { data: directProduct } = await supabase
          .from("products")
          .select(`id, name, description, short_description, specs, tags,
                   selling_price, stock_quantity, category, sub_category, unit, image_url, is_active, show_on_website`)
          .eq("id", slug!)
          .eq("is_active", true)
          .eq("show_on_website", true)
          .maybeSingle();

        if (directProduct) {
          const pd = directProduct as {
            id: string; name: string; description: string | null;
            short_description: string | null;
            specs: Record<string, unknown> | null;
            tags: string[] | null;
            selling_price: number | null; stock_quantity: number | null;
            category: string | null;
            sub_category: string | null;
            unit: string | null; image_url: string | null; is_active: boolean;
          };
          setProduct({ ...pd, product_web_meta: null });
          await hydrateGallery(pd.id, pd.image_url);
          await hydrateVariants(pd.id);

          if (pd.category) {
            const { data: relData } = await supabase
              .from("products")
              .select(`id, name, selling_price, category, sub_category, image_url, short_description,
                       product_web_meta(slug, tagline, vastu_direction),
                       product_images(url, is_primary, sort_order)`)
              .eq("category", pd.category)
              .eq("is_active", true)
              .eq("show_on_website", true)
              .neq("id", pd.id)
              .limit(4);
            setRelated((relData as unknown as RelatedProduct[]) ?? []);
          }
          await fetchCombosFor(pd.id);
        }
        setLoading(false);
        return;
      }

      const raw = data as unknown as {
        id: string; slug: string; tagline: string | null;
        vastu_direction: string[] | null; vastu_benefit: string[] | null;
        placement_note: string | null; where_to_use: string | null;
        expected_results: string | null; is_published: boolean;
        products: {
          id: string; name: string; description: string | null;
          short_description: string | null;
          specs: Record<string, unknown> | null;
          tags: string[] | null;
          selling_price: number | null; stock_quantity: number | null;
          category: string | null;
          sub_category: string | null;
          unit: string | null; image_url: string | null; is_active: boolean;
          show_on_website: boolean;
        };
      };

      // Honor the per-product publish toggle even when product_web_meta exists.
      // RLS also enforces this on the products table, but checking explicitly
      // keeps the "Product Not Found" view consistent with the listing pages.
      if (!raw.products?.show_on_website) {
        setProduct(null);
        setLoading(false);
        return;
      }

      setProduct({
        ...raw.products,
        product_web_meta: {
          id: raw.id, slug: raw.slug, tagline: raw.tagline,
          vastu_direction: raw.vastu_direction, vastu_benefit: raw.vastu_benefit,
          placement_note: raw.placement_note, where_to_use: raw.where_to_use,
          expected_results: raw.expected_results, is_published: raw.is_published,
        },
      });

      await hydrateGallery(raw.products.id, raw.products.image_url);
      await hydrateVariants(raw.products.id);

      if (raw.products.category) {
        const { data: relData } = await supabase
          .from("products")
          .select(`id, name, selling_price, category, sub_category, image_url, short_description,
                   product_web_meta(slug, tagline, vastu_direction),
                   product_images(url, is_primary, sort_order)`)
          .eq("category", raw.products.category)
          .eq("is_active", true)
          .eq("show_on_website", true)
          .neq("id", raw.products.id)
          .limit(4);
        setRelated((relData as unknown as RelatedProduct[]) ?? []);
      }

      await fetchCombosFor(raw.products.id);

      if (isB2B && profile?.id) {
        // profile.id IS the customers.id. Respect effective_from/effective_to
        // windows so an expired rate card never overrides selling_price.
        const today = new Date().toISOString().slice(0, 10);
        const { data: rateRow } = await supabase
          .from("customer_rate_cards")
          .select("rate")
          .eq("customer_id", profile.id)
          .eq("product_id", raw.products.id)
          .eq("is_active", true)
          .or(`effective_from.is.null,effective_from.lte.${today}`)
          .or(`effective_to.is.null,effective_to.gte.${today}`)
          .order("effective_from", { ascending: false, nullsFirst: false })
          .limit(1)
          .maybeSingle();
        setB2bRate((rateRow as { rate: number } | null)?.rate ?? null);
      } else {
        setB2bRate(null);
      }

      setLoading(false);
    }
    fetchProduct();
    return () => { cancelled = true; };
  }, [slug, isB2B, profile]);

  // Keyboard arrows navigate the gallery on desktop. Suppressed when the
  // lightbox is open (it owns its own keyboard handler) or while a typing
  // surface has focus.
  useEffect(() => {
    if (lightboxOpen || gallery.length < 2) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "ArrowLeft") {
        setActiveImageIdx((i) => Math.max(0, i - 1));
      } else if (e.key === "ArrowRight") {
        setActiveImageIdx((i) => Math.min(gallery.length - 1, i + 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxOpen, gallery.length]);

  if (loading) {
    return (
      <Layout>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-8 lg:gap-14">
            <div className="lg:max-w-[460px]">
              <div className="aspect-[4/5] bg-heer-stone rounded-2xl animate-pulse" />
            </div>
            <div className="space-y-4 animate-pulse">
              <div className="h-6 bg-heer-stone rounded w-1/3" />
              <div className="h-10 bg-heer-stone rounded w-3/4" />
              <div className="h-4 bg-heer-stone rounded w-1/2" />
              <div className="h-24 bg-heer-stone rounded w-full mt-4" />
              <div className="h-12 bg-heer-stone rounded w-full" />
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  if (!product) {
    return (
      <Layout>
        <div className="min-h-[60vh] flex items-center justify-center text-center px-4">
          <div>
            <h2 className="font-heading text-2xl text-heer-text mb-2">Product Not Found</h2>
            <p className="font-body text-heer-muted mb-5">This product might have been removed or the link is incorrect.</p>
            <Button asChild variant="outline" data-testid="button-back-to-products">
              <Link to="/products">Browse All Products</Link>
            </Button>
          </div>
        </div>
      </Layout>
    );
  }

  const meta = product.product_web_meta;
  const hasVariants = variants.length > 0;
  const selectedVariant = hasVariants
    ? variants.find((v) => v.id === selectedVariantId) ?? null
    : null;

  // Pricing precedence: B2B rate (product-level) → variant price (size) →
  // product.selling_price. Variants don't get rate-card discounts since
  // rate cards are keyed by product_id, not variant_id.
  const variantPrice = selectedVariant?.selling_price ?? null;
  const displayPrice =
    isB2B && b2bRate != null && b2bRate > 0
      ? b2bRate
      : variantPrice != null && variantPrice > 0
        ? variantPrice
        : product.selling_price;
  const hasPrice = displayPrice != null && displayPrice > 0;

  // Stock signal — variant stock takes precedence when a variant is selected.
  const variantStock = selectedVariant?.stock_quantity ?? null;
  const variantOutOfStock =
    hasVariants && typeof variantStock === "number" && variantStock <= 0;

  // Strikethrough only when the B2B rate is genuinely cheaper than the
  // public selling price.
  const showB2BDiscount =
    isB2B &&
    b2bRate != null && b2bRate > 0 &&
    product.selling_price != null && product.selling_price > 0 &&
    b2bRate < product.selling_price;
  const discountPct = showB2BDiscount
    ? Math.round(((product.selling_price! - b2bRate!) / product.selling_price!) * 100)
    : 0;
  const whatsappProductText = `Hi! I'm interested in "${product.name}". Can you tell me more?`;
  // Prefer the gallery's primary image (already sorted) over the legacy
  // products.image_url so cart entries match what the customer actually saw.
  const cartImageUrl = gallery[0]?.url ?? product.image_url;

  // ── SEO ───────────────────────────────────────────────────────────────
  // Title: "<Product> — <Subcategory or Category> · Site". Description
  // prefers tagline, then short_description, then a sensible default.
  const seoTitle = product.sub_category
    ? `${product.name} — ${product.sub_category}`
    : product.category
    ? `${product.name} — ${product.category}`
    : product.name;
  const seoDesc = clampDescription(
    meta?.tagline ?? product.short_description ?? product.description,
    `Buy ${product.name} online — authentic ${product.category ?? "Vastu remedy"} curated by Prachi Fulfagar. Pan-India shipping.`,
  );
  const seoImage = cartImageUrl ?? null;
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const productUrl = `${origin}/products/${meta?.slug ?? product.id}`;

  // Schema.org Product — drives rich snippets (price, availability) on Google.
  const productJsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: seoDesc,
    sku: product.id,
    ...(product.category ? { category: [product.category, product.sub_category].filter(Boolean).join(" > ") } : {}),
    ...(seoImage ? { image: seoImage } : {}),
    brand: { "@type": "Brand", name: SITE_NAME },
    url: productUrl,
  };
  if (hasPrice) {
    const stockOk = !variantOutOfStock;
    productJsonLd.offers = {
      "@type": "Offer",
      price: displayPrice,
      priceCurrency: "INR",
      url: productUrl,
      availability: stockOk
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    };
  }

  // BreadcrumbList — helps Google show breadcrumbs in SERPs.
  const breadcrumbItems: { name: string; url: string }[] = [
    { name: "Home", url: `${origin}/` },
    { name: "Products", url: `${origin}/products` },
  ];
  if (product.category) {
    breadcrumbItems.push({
      name: product.category,
      url: `${origin}/products?category=${encodeURIComponent(product.category)}`,
    });
  }
  if (product.sub_category) {
    breadcrumbItems.push({
      name: product.sub_category,
      url: `${origin}/products?category=${encodeURIComponent(product.category ?? "")}&sub_category=${encodeURIComponent(product.sub_category)}`,
    });
  }
  breadcrumbItems.push({ name: product.name, url: productUrl });
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: breadcrumbItems.map((b, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: b.name,
      item: b.url,
    })),
  };

  return (
    <Layout>
      <Seo
        title={seoTitle}
        description={seoDesc}
        type="product"
        image={seoImage}
        canonical={`/products/${meta?.slug ?? product.id}`}
        jsonLd={[productJsonLd, breadcrumbJsonLd]}
      />
      <div className="min-h-screen relative overflow-hidden">
        {/* Soft celestial backdrop — sun & moon motifs for a Vastu/astrology vibe */}
        <div className="absolute inset-0 bg-celestial opacity-[0.22] pointer-events-none" aria-hidden="true" />
        <div className="absolute inset-0 bg-gradient-to-b from-heer-cream via-heer-cream/85 to-heer-cream pointer-events-none" aria-hidden="true" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">

          {/* Breadcrumb */}
          <nav className="flex items-center gap-1.5 mb-5 font-body text-xs text-heer-muted" aria-label="Breadcrumb">
            <Link to="/" className="hover:text-heer-terra transition-colors">Home</Link>
            <ChevronRight className="w-3 h-3" />
            <Link to="/products" className="hover:text-heer-terra transition-colors">Products</Link>
            {product.category && (
              <>
                <ChevronRight className="w-3 h-3" />
                <Link to={`/products?category=${encodeURIComponent(product.category)}`} className="hover:text-heer-terra transition-colors">{product.category}</Link>
              </>
            )}
            {product.sub_category && (
              <>
                <ChevronRight className="w-3 h-3" />
                <Link
                  to={`/products?category=${encodeURIComponent(product.category ?? "")}&sub_category=${encodeURIComponent(product.sub_category)}`}
                  className="hover:text-heer-terra transition-colors truncate max-w-[160px]"
                >
                  {product.sub_category}
                </Link>
              </>
            )}
            <ChevronRight className="w-3 h-3" />
            <span className="text-heer-text font-medium truncate max-w-[200px]">{product.name}</span>
          </nav>

          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-1.5 font-accent text-xs text-heer-muted hover:text-heer-terra transition-colors mb-5"
            data-testid="button-back"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </button>

          {/* Main Layout — image kept compact (max-w on desktop) so it
              reads as an editorial product portrait, not a hero billboard. */}
          <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-8 lg:gap-14 mb-10 items-start">

            {/* ── LEFT: Image gallery ─────────────────────────────────── */}
            <div className="space-y-3 lg:sticky lg:top-24 lg:max-w-[460px]">
              {/* Main image — softer, contained framing */}
              <div className="relative bg-gradient-to-br from-white via-heer-cream-alt/40 to-heer-stone/30 rounded-2xl border border-heer-sand/70 overflow-hidden shadow-[0_4px_20px_rgba(192,92,50,0.06)]" data-testid="product-image-container">
                <div
                  className="aspect-square overflow-hidden cursor-pointer relative touch-pan-y"
                  onMouseEnter={() => setZoomActive(true)}
                  onMouseLeave={() => setZoomActive(false)}
                  onClick={() => {
                    // Suppress click if a touch swipe just changed the image —
                    // mobile browsers still synthesise a click after touchend.
                    if (swipeHandledRef.current) {
                      swipeHandledRef.current = false;
                      return;
                    }
                    // Click advances to next image (cycles back to start).
                    if (gallery.length > 1) {
                      setActiveImageIdx((i) => (i + 1) % gallery.length);
                    }
                  }}
                  onTouchStart={(e) => {
                    if (e.touches.length !== 1) return;
                    swipeStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
                    swipeHandledRef.current = false;
                  }}
                  onTouchEnd={(e) => {
                    const start = swipeStartRef.current;
                    swipeStartRef.current = null;
                    if (!start) return;
                    const t = e.changedTouches[0];
                    const dx = t.clientX - start.x;
                    const dy = t.clientY - start.y;
                    // Any meaningful horizontal drag should suppress the
                    // synthetic click, even if it didn't reach the swipe
                    // threshold or there's nowhere to advance to.
                    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
                      swipeHandledRef.current = true;
                    }
                    if (gallery.length < 2) return;
                    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
                      if (dx < 0 && activeImageIdx < gallery.length - 1) {
                        setActiveImageIdx(activeImageIdx + 1);
                      } else if (dx > 0 && activeImageIdx > 0) {
                        setActiveImageIdx(activeImageIdx - 1);
                      }
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={gallery.length > 1 ? "Show next image" : "Product image"}
                  data-testid="main-image-trigger"
                >
                  {gallery.length > 0 ? (
                    <img
                      src={gallery[activeImageIdx]?.url ?? gallery[0].url}
                      alt={gallery[activeImageIdx]?.alt_text ?? product.name}
                      className={`w-full h-full object-contain p-6 transition-transform duration-500 ${zoomActive ? "scale-105" : "scale-100"}`}
                      draggable={false}
                      data-testid="img-product"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-heer-stone/40">
                      <Package className="w-20 h-20 text-heer-sand mb-2" />
                      <span className="font-accent text-xs text-heer-muted uppercase tracking-widest">No Image</span>
                    </div>
                  )}

                  {/* Top-right actions: Share + Wishlist */}
                  <div className="absolute top-3 right-3 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={async (e) => {
                        e.stopPropagation();
                        const shareUrl = window.location.href;
                        const shareData = {
                          title: product.name,
                          text: product.short_description ?? `Check out ${product.name} on House of Remedies by HEER`,
                          url: shareUrl,
                        };
                        try {
                          if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
                            await navigator.share(shareData);
                            return;
                          }
                          await navigator.clipboard.writeText(shareUrl);
                          toast({ title: "Link copied to clipboard" });
                        } catch (err) {
                          // User dismissed share sheet — silent
                          if ((err as Error)?.name === "AbortError") return;
                          toast({
                            title: "Couldn't share",
                            description: "Try copying the URL from the address bar.",
                            variant: "destructive",
                          });
                        }
                      }}
                      className="w-8 h-8 bg-white/90 backdrop-blur-sm rounded-full flex items-center justify-center text-heer-muted hover:text-heer-terra hover:bg-white transition-all shadow-sm"
                      aria-label="Share product"
                      data-testid="button-share"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const wasIn = isInWishlist(product.id);
                        toggleWishlist({
                          productId: product.id,
                          name: product.name,
                          slug: meta?.slug ?? product.id,
                          imageUrl: cartImageUrl,
                          category: product.category,
                          sellingPrice: product.selling_price,
                        });
                        toast({
                          title: wasIn ? "Removed from wishlist" : "Added to wishlist",
                        });
                      }}
                      className={cn(
                        "w-8 h-8 backdrop-blur-sm rounded-full flex items-center justify-center transition-all shadow-sm",
                        isInWishlist(product.id)
                          ? "bg-heer-terra text-white hover:bg-heer-terra/90"
                          : "bg-white/90 text-heer-muted hover:text-heer-terra hover:bg-white",
                      )}
                      aria-label={isInWishlist(product.id) ? "Remove from wishlist" : "Add to wishlist"}
                      aria-pressed={isInWishlist(product.id)}
                      data-testid="button-wishlist"
                    >
                      <Heart
                        className={cn("w-3.5 h-3.5", isInWishlist(product.id) && "fill-current")}
                      />
                    </button>
                  </div>
                </div>
              </div>

              {/* Thumbnail row — only render when there are 2+ real images.
                  Wrapped in a relative container so we can overlay scroll
                  arrows when there are more thumbnails than fit on-screen. */}
              {gallery.length > 1 && (
                <ThumbnailRow
                  gallery={gallery}
                  productName={product.name}
                  activeIdx={activeImageIdx}
                  onSelect={setActiveImageIdx}
                />
              )}
            </div>

            {/* ── RIGHT: Product info ─────────────────────────────────── */}
            <div className="space-y-5">

              {/* Header */}
              <div>
                {meta?.vastu_direction && meta.vastu_direction.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-3" data-testid="badges-direction">
                    {meta.vastu_direction.map((d) => (
                      <span key={d} className="inline-flex items-center gap-1 bg-heer-gold/12 text-heer-gold border border-heer-gold/25 rounded-full px-2.5 py-1 text-[10px] font-accent font-semibold tracking-wider uppercase">
                        <MapPin className="w-2.5 h-2.5" /> {d}
                      </span>
                    ))}
                  </div>
                )}

                {product.category && (
                  <p className="font-accent text-heer-gold text-[10px] uppercase tracking-[0.22em] mb-1.5 font-medium">{product.category}</p>
                )}

                <h1 className="font-heading text-2xl md:text-3xl text-heer-text leading-tight tracking-tight" data-testid="text-product-name">
                  {product.name}
                </h1>

                {(meta?.tagline || product.short_description) && (
                  <p className="font-body text-heer-muted text-sm mt-2 leading-relaxed italic" data-testid="text-product-tagline">
                    "{meta?.tagline ?? product.short_description}"
                  </p>
                )}

                {/* Tags — muted chips that surface ERP-side keywords. */}
                {product.tags && product.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3" data-testid="row-tags">
                    {product.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center bg-heer-stone/60 text-heer-muted border border-heer-sand rounded-full px-2 py-0.5 text-[10px] font-accent uppercase tracking-wider"
                        data-testid={`tag-${tag}`}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                {/* Rating placeholder */}
                <div className="flex items-center gap-2 mt-3">
                  <div className="flex items-center gap-0.5">
                    {[1,2,3,4,5].map(i => <span key={i} className="text-heer-terra text-sm">★</span>)}
                  </div>
                  <span className="font-accent text-xs text-heer-muted">5.0 · Trusted by 500+ homes</span>
                </div>
              </div>

              {/* Benefit chips */}
              {meta?.vastu_benefit && meta.vastu_benefit.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {meta.vastu_benefit.map((b) => (
                    <span key={b} className="inline-flex items-center gap-1 bg-white border border-heer-sand text-heer-text rounded-full px-2.5 py-1 text-[11px] font-accent font-medium" data-testid={`badge-benefit-${b}`}>
                      <Sparkles className="w-2.5 h-2.5 text-heer-terra" /> {b}
                    </span>
                  ))}
                </div>
              )}

              {/* SIZE SELECTOR — only when this product carries variants */}
              {hasVariants && (
                <div className="bg-white border border-heer-sand rounded-2xl p-4 shadow-sm" data-testid="block-size-selector">
                  <div className="flex items-baseline justify-between mb-2.5">
                    <p className="font-accent text-[11px] uppercase tracking-wider text-heer-muted">
                      Size{selectedVariant?.name ? <>: <span className="text-heer-text font-semibold normal-case tracking-normal">{selectedVariant.name}</span></> : null}
                    </p>
                    {variants.length > 1 && (
                      <p className="font-body text-[11px] text-heer-muted">{variants.length} sizes</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {variants.map((v) => {
                      const out = typeof v.stock_quantity === "number" && v.stock_quantity <= 0;
                      const active = v.id === selectedVariantId;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setSelectedVariantId(v.id)}
                          disabled={out}
                          className={cn(
                            "min-w-[3.25rem] px-3 py-2 rounded-lg border font-accent text-sm font-medium transition-all",
                            active
                              ? "border-heer-terra bg-heer-terra text-white shadow-[0_3px_10px_rgba(192,92,50,0.25)]"
                              : "border-heer-sand bg-white text-heer-text hover:border-heer-terra/50 hover:bg-heer-stone/40",
                            out && "opacity-50 line-through cursor-not-allowed hover:border-heer-sand hover:bg-white",
                          )}
                          data-testid={`button-variant-${v.id}`}
                          aria-pressed={active}
                        >
                          {v.name ?? "—"}
                        </button>
                      );
                    })}
                  </div>
                  {variantOutOfStock && (
                    <p className="font-body text-xs text-red-600 mt-2.5" data-testid="text-variant-out-of-stock">
                      This size is currently out of stock.
                    </p>
                  )}
                </div>
              )}

              {/* PRICE BLOCK — gated by Shopping Mode */}
              <div className="bg-gradient-to-br from-white via-heer-cream-alt to-heer-stone/40 border border-heer-sand rounded-2xl p-5 shadow-sm" data-testid="block-price">
                {isShoppingMode && hasPrice ? (
                  <>
                    <p className="font-accent text-[10px] uppercase tracking-wider text-heer-muted mb-1">{isB2B ? "B2B Rate" : "Price"}</p>
                    <div className="flex items-baseline gap-2.5 mb-1 flex-wrap">
                      <span className="font-accent text-4xl text-heer-terra font-semibold tracking-tight tabular-nums" data-testid="text-price">
                        ₹{displayPrice!.toLocaleString("en-IN")}
                      </span>
                      {showB2BDiscount && (
                        <>
                          <span
                            className="font-accent text-lg text-heer-muted line-through tabular-nums"
                            data-testid="text-mrp"
                          >
                            ₹{product.selling_price!.toLocaleString("en-IN")}
                          </span>
                          <span className="font-accent text-[10px] uppercase tracking-wider bg-heer-gold/15 text-heer-gold px-2 py-0.5 rounded-full font-semibold">
                            Save {discountPct}%
                          </span>
                        </>
                      )}
                      {variantOutOfStock ? (
                        <span
                          className="inline-flex items-center gap-1 font-accent text-[10px] uppercase tracking-wider bg-red-50 text-red-700 px-2 py-0.5 rounded-full font-semibold"
                          data-testid="badge-stock"
                        >
                          Out of Stock
                        </span>
                      ) : typeof variantStock === "number" && variantStock > 0 && variantStock <= 5 ? (
                        <span
                          className="inline-flex items-center gap-1.5 font-accent text-[10px] uppercase tracking-wider bg-amber-500 text-white px-2.5 py-0.5 rounded-full font-semibold shadow-sm"
                          data-testid="badge-stock"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                          Hurry — only {variantStock} left
                        </span>
                      ) : typeof product.stock_quantity === "number" && product.stock_quantity > 0 && product.stock_quantity <= 5 && !hasVariants ? (
                        <span
                          className="inline-flex items-center gap-1.5 font-accent text-[10px] uppercase tracking-wider bg-amber-500 text-white px-2.5 py-0.5 rounded-full font-semibold shadow-sm"
                          data-testid="badge-stock"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                          Hurry — only {product.stock_quantity} left
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 font-accent text-[10px] uppercase tracking-wider bg-heer-green/15 text-heer-green px-2 py-0.5 rounded-full font-semibold"
                          data-testid="badge-stock"
                        >
                          <CheckCircle className="w-2.5 h-2.5" /> In Stock
                        </span>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <p className="font-accent text-[10px] uppercase tracking-wider text-heer-muted mb-1">Pricing</p>
                    <p className="font-heading text-xl text-heer-text font-semibold mb-1" data-testid="text-price-on-request">Price on Request</p>
                    <p className="font-body text-xs text-heer-muted">Contact us for current pricing & availability.</p>
                  </>
                )}
              </div>

              {/* CTAs — single primary action, slim secondary, quiet help row */}
              <div className="space-y-3" data-testid="block-cta">
                {/* Shopping Mode ON + price available → primary Add to Cart, slim Buy Now */}
                {isShoppingMode && hasPrice && !isB2B && (() => {
                  // For variant products, the cart line carries the variant
                  // id+label so different sizes stack as distinct lines and
                  // the server prices from product_variants.
                  const cartPayload = {
                    kind: "product" as const,
                    id: product.id,
                    name: product.name,
                    imageUrl: cartImageUrl,
                    unit: product.unit,
                    unitPrice: displayPrice!,
                    slug: meta?.slug ?? product.id,
                    ...(selectedVariant
                      ? {
                          variantId: selectedVariant.id,
                          variantName: selectedVariant.name?.trim() || undefined,
                        }
                      : {}),
                  };
                  // Block add-to-cart when the chosen size is sold out, or when
                  // a variant product has no selectable variant at all.
                  const cartDisabled = variantOutOfStock || (hasVariants && !selectedVariant);
                  return (
                    <>
                      <Button
                        size="lg"
                        disabled={cartDisabled}
                        onClick={() => {
                          addItem(cartPayload);
                          setAddedFlash(true);
                          setTimeout(() => setAddedFlash(false), 1500);
                        }}
                        className="w-full h-12 gap-2 bg-heer-terra hover:bg-heer-terra-dark text-white font-accent text-sm tracking-wide shadow-[0_6px_18px_rgba(192,92,50,0.25)] disabled:opacity-60 disabled:cursor-not-allowed"
                        data-testid="button-add-to-cart"
                      >
                        <ShoppingCart className="w-4 h-4" />
                        {variantOutOfStock
                          ? "Size Out of Stock"
                          : addedFlash
                            ? "Added to Cart"
                            : "Add to Cart"}
                      </Button>
                      <button
                        type="button"
                        disabled={cartDisabled}
                        onClick={() => {
                          addItem(cartPayload);
                          openCart();
                        }}
                        className="w-full h-10 inline-flex items-center justify-center gap-1.5 rounded-md border border-heer-terra/30 text-heer-terra font-accent text-xs tracking-wide hover:bg-heer-terra/5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                        data-testid="button-buy-now"
                      >
                        <Zap className="w-3.5 h-3.5" /> Buy Now
                      </button>
                    </>
                  );
                })()}

                {/* Quiet help row — text links, not loud buttons. */}
                <div className="flex items-center justify-center gap-4 pt-1 text-xs font-accent text-heer-muted">
                  <button
                    type="button"
                    onClick={() => setInquiryOpen(true)}
                    className="inline-flex items-center gap-1.5 hover:text-heer-terra transition-colors"
                    data-testid="button-send-inquiry"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> Send Inquiry
                  </button>
                  <span className="w-px h-3 bg-heer-sand" aria-hidden="true" />
                  <a
                    href={`https://wa.me/918275267680?text=${encodeURIComponent(whatsappProductText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 hover:text-[#25D366] transition-colors"
                    data-testid="button-whatsapp-product"
                  >
                    <Phone className="w-3.5 h-3.5" /> Chat on WhatsApp
                  </a>
                </div>
              </div>

              {/* Tabs */}
              <div className="pt-2">
                <Tabs defaultValue="where" data-testid="tabs-product-info">
                  <TabsList className="w-full bg-heer-stone/60">
                    <TabsTrigger value="where" className="flex-1 text-xs sm:text-sm font-accent" data-testid="tab-where-to-use">Where to Use</TabsTrigger>
                    <TabsTrigger value="results" className="flex-1 text-xs sm:text-sm font-accent" data-testid="tab-expected-results">Benefits</TabsTrigger>
                    <TabsTrigger value="placement" className="flex-1 text-xs sm:text-sm font-accent" data-testid="tab-placement-note">Placement</TabsTrigger>
                  </TabsList>

                  <TabsContent value="where" className="mt-4 bg-white border border-heer-sand rounded-xl p-4">
                    {meta?.where_to_use ? (
                      <p className="font-body text-heer-text/85 text-sm leading-relaxed" data-testid="text-where-to-use">{meta.where_to_use}</p>
                    ) : (
                      <p className="font-body text-heer-muted text-sm italic">Connect with our Vastu expert on WhatsApp for personalized placement guidance for this remedy.</p>
                    )}
                  </TabsContent>

                  <TabsContent value="results" className="mt-4 bg-white border border-heer-sand rounded-xl p-4">
                    {meta?.expected_results ? (
                      <p className="font-body text-heer-text/85 text-sm leading-relaxed" data-testid="text-expected-results">{meta.expected_results}</p>
                    ) : (
                      <p className="font-body text-heer-muted text-sm italic">Each remedy is curated for tangible energy shifts. Reach out for the specific benefits of this product.</p>
                    )}
                  </TabsContent>

                  <TabsContent value="placement" className="mt-4 bg-white border border-heer-sand rounded-xl p-4">
                    {meta?.placement_note ? (
                      <p className="font-body text-heer-text/85 text-sm leading-relaxed" data-testid="text-placement-note">{meta.placement_note}</p>
                    ) : (
                      <p className="font-body text-heer-muted text-sm italic">Detailed placement notes will be shared along with your order. WhatsApp us for instant guidance.</p>
                    )}
                  </TabsContent>
                </Tabs>
              </div>
            </div>
          </div>

          {/* Description block */}
          {product.description && product.description.trim().length > 0 && (
            <div className="bg-white border border-heer-sand rounded-2xl p-6 md:p-8 mb-10" data-testid="block-description">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="w-4 h-4 text-heer-terra" />
                <h3 className="font-heading text-lg text-heer-text font-semibold">About This Remedy</h3>
              </div>
              <p className="font-body text-heer-text/80 leading-relaxed text-[15px]">{product.description}</p>
            </div>
          )}

          {/* Specifications block — rendered as a key/value table when the
              ERP populates `specs` (a free-form JSONB object on products). */}
          {product.specs &&
            typeof product.specs === "object" &&
            !Array.isArray(product.specs) &&
            Object.keys(product.specs).length > 0 && (
              <div
                className="bg-white border border-heer-sand rounded-2xl p-6 md:p-8 mb-10"
                data-testid="block-specs"
              >
                <div className="flex items-center gap-2 mb-4">
                  <Package className="w-4 h-4 text-heer-terra" />
                  <h3 className="font-heading text-lg text-heer-text font-semibold">
                    Specifications
                  </h3>
                </div>
                <dl className="grid sm:grid-cols-2 gap-x-8 gap-y-3">
                  {Object.entries(product.specs).map(([k, v]) => (
                    <div
                      key={k}
                      className="flex justify-between items-baseline gap-3 border-b border-heer-sand/60 pb-2"
                      data-testid={`spec-${k}`}
                    >
                      <dt className="font-accent text-[11px] uppercase tracking-wider text-heer-muted">
                        {humanizeSpecKey(k)}
                      </dt>
                      <dd className="font-body text-sm text-heer-text/85 text-right">
                        {formatSpecValue(v)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

          {/* Why HEER strip */}
          <div className="bg-heer-text rounded-2xl p-6 md:p-8 mb-10 text-white">
            <div className="grid md:grid-cols-4 gap-5">
              <div>
                <p className="font-accent text-heer-gold text-[10px] uppercase tracking-[0.22em] mb-1">Why HEER</p>
                <h3 className="font-heading text-lg leading-snug">Authentic Vastu remedies, curated by Prachi.</h3>
              </div>
              {[
                { icon: <Shield className="w-4 h-4" />, t: "Expert-Curated", d: "Each item personally vetted by our Vastu consultant" },
                { icon: <Truck className="w-4 h-4" />, t: "Fast Shipping", d: "Pan-India delivery, carefully packed" },
                { icon: <Headphones className="w-4 h-4" />, t: "Personal Guidance", d: "Direct WhatsApp support before & after purchase" },
              ].map(item => (
                <div key={item.t}>
                  <div className="w-8 h-8 rounded-full bg-heer-terra/20 flex items-center justify-center text-heer-terra mb-2">{item.icon}</div>
                  <p className="font-heading text-sm font-semibold mb-1">{item.t}</p>
                  <p className="font-body text-xs text-white/60 leading-relaxed">{item.d}</p>
                </div>
              ))}
            </div>
          </div>

          {/* ── Combo offers that include this product ─────────────────── */}
          {combos.length > 0 && (
            <section className="mb-8" data-testid="section-combos">
              <div className="flex items-end justify-between mb-5">
                <div>
                  <p className="font-accent text-heer-gold text-[10px] uppercase tracking-[0.22em] mb-1">Save with a curated set</p>
                  <h2 className="font-heading text-2xl text-heer-text">Combos with this product</h2>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {combos.map((c) => {
                  const itemCount = c.product_bundle_items?.length ?? 0;
                  const savings = c.mrp && c.mrp > c.bundle_price ? c.mrp - c.bundle_price : 0;
                  const savingsPct = c.mrp && c.mrp > 0 ? Math.round((savings / c.mrp) * 100) : 0;
                  return (
                    <Link
                      key={c.id}
                      to={`/bundles/${c.slug}`}
                      className="group flex bg-white border border-heer-sand rounded-2xl overflow-hidden hover:border-heer-terra/40 hover:shadow-md transition-all"
                      data-testid={`link-combo-${c.slug}`}
                    >
                      {c.image_url ? (
                        <img src={c.image_url} alt={c.name} className="w-28 h-28 object-cover shrink-0" loading="lazy" />
                      ) : (
                        <div className="w-28 h-28 bg-heer-stone shrink-0 flex items-center justify-center">
                          <Package className="w-8 h-8 text-heer-sand" />
                        </div>
                      )}
                      <div className="flex-1 p-3 min-w-0">
                        <p className="font-accent text-[10px] uppercase tracking-wider text-heer-terra mb-0.5">
                          Combo · {itemCount} item{itemCount === 1 ? "" : "s"}
                        </p>
                        <h3 className="font-heading text-sm text-heer-text font-semibold leading-snug mb-1 line-clamp-2 group-hover:text-heer-terra transition-colors">
                          {c.name}
                        </h3>
                        <div className="flex items-baseline gap-2 flex-wrap">
                          <span className="font-heading text-base text-heer-text font-semibold">
                            ₹{Math.round(c.bundle_price).toLocaleString("en-IN")}
                          </span>
                          {c.mrp && c.mrp > c.bundle_price && (
                            <>
                              <span className="font-body text-xs text-heer-muted line-through">
                                ₹{Math.round(c.mrp).toLocaleString("en-IN")}
                              </span>
                              <span className="font-accent text-[10px] font-semibold text-green-700">
                                Save {savingsPct}%
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {/* Spacer so mobile sticky CTA never covers the last section */}
          <div className="h-20 lg:hidden" aria-hidden="true" />

          {/* Related products */}
          {related.length > 0 && (
            <section className="mb-6" data-testid="section-related">
              <div className="flex items-end justify-between mb-5">
                <div>
                  <p className="font-accent text-heer-gold text-[10px] uppercase tracking-[0.22em] mb-1">You may also like</p>
                  <h2 className="font-heading text-2xl text-heer-text">Related Remedies</h2>
                </div>
                <Link to={`/products?category=${encodeURIComponent(product.category ?? "")}`} className="font-accent text-xs text-heer-terra hover:underline hidden sm:flex items-center gap-1">
                  View all {product.category} <ChevronRight className="w-3 h-3" />
                </Link>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {related.map((p) => (
                  <ProductCard
                    key={p.id}
                    id={p.id}
                    name={p.name}
                    slug={p.product_web_meta?.slug ?? p.id}
                    tagline={p.product_web_meta?.tagline ?? p.short_description}
                    imageUrl={pickPrimaryImage(p.product_images, p.image_url)}
                    category={p.category}
                    subCategory={p.sub_category}
                    sellingPrice={p.selling_price}
                    vastuDirection={p.product_web_meta?.vastu_direction}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* ── Mobile sticky Add-to-Cart bar ──────────────────────────────
          Only shown on mobile, only when shopping mode is on, the product
          has a real price, and the buyer isn't B2B (B2B uses inquiry flow). */}
      {isShoppingMode && hasPrice && !isB2B && (() => {
        const stickyDisabled = variantOutOfStock || (hasVariants && !selectedVariant);
        const stickyCartPayload = {
          kind: "product" as const,
          id: product.id,
          name: product.name,
          imageUrl: cartImageUrl,
          unit: product.unit,
          unitPrice: displayPrice!,
          slug: meta?.slug ?? product.id,
          ...(selectedVariant
            ? {
                variantId: selectedVariant.id,
                variantName: selectedVariant.name?.trim() || undefined,
              }
            : {}),
        };
        return (
          <div
            className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-heer-sand shadow-[0_-4px_20px_rgba(0,0,0,0.08)] px-4 py-2.5 flex items-center gap-3"
            data-testid="mobile-sticky-cta"
          >
            <div className="flex-1 min-w-0">
              <p className="font-accent text-[9px] uppercase tracking-wider text-heer-muted leading-none">
                {selectedVariant?.name ? selectedVariant.name : isB2B ? "B2B Price" : "Price"}
              </p>
              <p className="font-heading text-lg text-heer-text font-semibold leading-tight truncate">
                ₹{Math.round(displayPrice!).toLocaleString("en-IN")}
                {product.unit && <span className="font-body text-xs text-heer-muted ml-1">/{product.unit}</span>}
              </p>
            </div>
            <Button
              size="sm"
              disabled={stickyDisabled}
              onClick={() => {
                addItem(stickyCartPayload);
                openCart();
              }}
              className="h-11 px-4 gap-1.5 bg-heer-terra hover:bg-heer-terra-dark text-white font-accent text-xs tracking-wide shrink-0 disabled:opacity-50"
              data-testid="button-mobile-sticky-add"
            >
              <ShoppingCart className="w-4 h-4" />
              {stickyDisabled ? (variantOutOfStock ? "Out of Stock" : "Pick a size") : "Add to Cart"}
            </Button>
          </div>
        );
      })()}

      <InquiryModal
        open={inquiryOpen}
        onOpenChange={setInquiryOpen}
        productId={product.id}
        productName={product.name}
      />

      <ImageLightbox
        open={lightboxOpen && gallery.length > 0}
        images={gallery}
        index={Math.min(activeImageIdx, Math.max(0, gallery.length - 1))}
        onClose={() => setLightboxOpen(false)}
        onIndexChange={setActiveImageIdx}
        productName={product.name}
      />
    </Layout>
  );
}
