import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Shield, Star, Truck, Headphones, Sparkles, CheckCircle, Tag, Package } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { Layout } from "@/components/layout/Layout";
import { ProductCard } from "@/components/shared/ProductCard";
import { Seo } from "@/components/shared/Seo";
import { Button } from "@/components/ui/button";

interface FeaturedProduct {
  id: string;
  name: string;
  selling_price: number | null;
  category: string | null;
  sub_category: string | null;
  image_url: string | null;
  short_description: string | null;
  stock_quantity: number | null;
  product_web_meta: { slug: string; tagline: string | null; vastu_direction: string[] | null } | null;
  product_images: { url: string; is_primary: boolean; sort_order: number }[] | null;
}

interface FeaturedBundle {
  id: string;
  name: string;
  slug: string;
  short_description: string | null;
  image_url: string | null;
  bundle_price: number;
  mrp: number | null;
  product_bundle_items: { id: string }[] | null;
}

// Pick the best display image: primary first, then lowest sort_order, then
// fall back to products.image_url for legacy rows that don't have any
// product_images yet.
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

/* ── Decorative compass SVG ─────────────────────────────────────────── */
function CompassRose({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 400" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <circle cx="200" cy="200" r="185" stroke="#C05C32" strokeWidth="0.8" strokeDasharray="6 8" opacity="0.22" />
      <circle cx="200" cy="200" r="155" stroke="#B8835A" strokeWidth="0.5" opacity="0.15" />
      <circle cx="200" cy="200" r="120" stroke="#C05C32" strokeWidth="0.5" strokeDasharray="3 5" opacity="0.13" />
      <circle cx="200" cy="200" r="85"  stroke="#B8835A" strokeWidth="0.5" opacity="0.11" />
      <circle cx="200" cy="200" r="52"  stroke="#C05C32" strokeWidth="0.5" opacity="0.18" />
      <line x1="200" y1="15"  x2="200" y2="385" stroke="#C05C32" strokeWidth="0.6" opacity="0.18" />
      <line x1="15"  y1="200" x2="385" y2="200" stroke="#C05C32" strokeWidth="0.6" opacity="0.18" />
      <line x1="69"  y1="69"  x2="331" y2="331" stroke="#B8835A" strokeWidth="0.4" opacity="0.11" />
      <line x1="331" y1="69"  x2="69"  y2="331" stroke="#B8835A" strokeWidth="0.4" opacity="0.11" />
      <polygon points="200,24 207,128 200,143 193,128" fill="#C05C32" opacity="0.55" />
      <polygon points="200,376 193,272 200,257 207,272" fill="#7A6153" opacity="0.3" />
      <polygon points="376,200 272,193 257,200 272,207" fill="#C05C32" opacity="0.42" />
      <polygon points="24,200 128,207 143,200 128,193"  fill="#7A6153" opacity="0.28" />
      <circle cx="200" cy="200" r="9" fill="#C05C32" opacity="0.45" />
      <circle cx="200" cy="200" r="4" fill="#B8835A" opacity="0.75" />
      {Array.from({ length: 32 }).map((_, i) => {
        const a = (i * 360) / 32, r = (a * Math.PI) / 180, r1 = 155, r2 = i % 4 === 0 ? 143 : 150;
        return <line key={i} x1={200+r1*Math.sin(r)} y1={200-r1*Math.cos(r)} x2={200+r2*Math.sin(r)} y2={200-r2*Math.cos(r)} stroke="#C05C32" strokeWidth={i%4===0?"1":"0.5"} opacity="0.18" />;
      })}
      <text x="200" y="11"  textAnchor="middle" fill="#C05C32" fontSize="11" fontFamily="serif" opacity="0.55">N</text>
      <text x="200" y="397" textAnchor="middle" fill="#7A6153" fontSize="11" fontFamily="serif" opacity="0.4">S</text>
      <text x="393" y="204" textAnchor="middle" fill="#C05C32" fontSize="11" fontFamily="serif" opacity="0.45">E</text>
      <text x="7"   y="204" textAnchor="middle" fill="#7A6153" fontSize="11" fontFamily="serif" opacity="0.38">W</text>
    </svg>
  );
}

function MandalaRing({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 300 300" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <circle cx="150" cy="150" r="140" stroke="#C05C32" strokeWidth="0.7" strokeDasharray="4 7" opacity="0.2"/>
      <circle cx="150" cy="150" r="110" stroke="#B8835A" strokeWidth="0.5" opacity="0.14"/>
      <circle cx="150" cy="150" r="80"  stroke="#C05C32" strokeWidth="0.5" strokeDasharray="2 5" opacity="0.14"/>
      <circle cx="150" cy="150" r="50"  stroke="#B8835A" strokeWidth="0.5" opacity="0.11"/>
      <circle cx="150" cy="150" r="22"  stroke="#C05C32" strokeWidth="0.8" opacity="0.22"/>
      {Array.from({length:8}).map((_,i)=>{const a=(i*45*Math.PI)/180,x1=150+22*Math.sin(a),y1=150-22*Math.cos(a),x2=150+80*Math.sin(a),y2=150-80*Math.cos(a);return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#C05C32" strokeWidth="0.5" opacity="0.16"/>})}
      {Array.from({length:12}).map((_,i)=>{const a=(i*30*Math.PI)/180;return <circle key={i} cx={150+110*Math.sin(a)} cy={150-110*Math.cos(a)} r="2" fill="#C05C32" opacity="0.16"/>})}
    </svg>
  );
}

// 8 cardinal/intercardinal directions with their Vastu meaning. Used as the
// primary "Shop by …" entry point on the homepage (replacing the old
// hardcoded category collection).
const DIRECTIONS = [
  { dir: "North",       desc: "Wealth & Career",            ruler: "Kuber",     element: "Water" },
  { dir: "North-East",  desc: "Wisdom & Spirituality",      ruler: "Ishanya",   element: "Water+" },
  { dir: "East",        desc: "Health & Family",            ruler: "Indra",     element: "Air" },
  { dir: "South-East",  desc: "Fire & Prosperity",          ruler: "Agni",      element: "Fire" },
  { dir: "South",       desc: "Fame & Reputation",          ruler: "Yama",      element: "Earth" },
  { dir: "South-West",  desc: "Stability & Relationships",  ruler: "Niruti",    element: "Earth+" },
  { dir: "West",        desc: "Creativity & Children",      ruler: "Varuna",    element: "Water" },
  { dir: "North-West",  desc: "Travel & Helpful People",    ruler: "Vayu",      element: "Air" },
];

// Two-letter abbreviation used on the direction tiles' compass badge.
function dirAbbr(d: string): string {
  if (!d.includes("-")) return d.charAt(0);
  const [a, b] = d.split("-");
  return a.charAt(0) + b.charAt(0);
}

const TRUST_ITEMS = [
  { icon: <Shield className="w-4 h-4" />, label: "100% Authentic" },
  { icon: <Star className="w-4 h-4" />, label: "Expert-Curated" },
  { icon: <Truck className="w-4 h-4" />, label: "Pan-India Shipping" },
  { icon: <Headphones className="w-4 h-4" />, label: "WhatsApp Support" },
];

const STEPS = [
  { n: "01", title: "Identify Your Direction", desc: "Know which Vastu zone in your home needs balancing." },
  { n: "02", title: "Choose Your Remedy", desc: "Browse by direction, concern or category — each product is placement-guided." },
  { n: "03", title: "Feel the Shift", desc: "Place your remedy as guided and experience the energy transformation." },
];

export default function HomePage() {
  const { profile } = useAuth();
  const [products, setProducts] = useState<FeaturedProduct[]>([]);
  const [b2bRates, setB2bRates] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [bundles, setBundles] = useState<FeaturedBundle[]>([]);

  const isB2B = profile?.category === "B2B";

  useEffect(() => {
    // Note: `show_on_website = true` is also enforced by RLS on the backend.
    // The explicit filter keeps the query plan predictable and signals intent.
    supabase
      .from("products")
      .select(`id, name, selling_price, category, sub_category, image_url, short_description, stock_quantity,
               product_web_meta(slug, tagline, vastu_direction),
               product_images(url, is_primary, sort_order)`)
      .eq("is_active", true)
      .eq("show_on_website", true)
      .limit(12)
      .then(({ data }) => {
        const rows = (data as unknown as FeaturedProduct[]) ?? [];
        // Show products that have *any* image (gallery or legacy image_url).
        // Sort so in-stock items always appear before out-of-stock — the
        // "Featured" rail should never lead with something the user can't buy.
        // Treat null stock as in-stock (made-to-order parents); 0 is OOS.
        const inStock = (p: FeaturedProduct) =>
          p.stock_quantity === null || p.stock_quantity > 0;
        const visible = rows
          .filter((p) => (p.product_images && p.product_images.length > 0) || p.image_url)
          .sort((a, b) => Number(inStock(b)) - Number(inStock(a)))
          .slice(0, 8);
        setProducts(visible);
        setLoading(false);
      });
  }, []);

  // Featured bundles rail — same gating rules the API uses.
  useEffect(() => {
    const today = new Date().toISOString();
    supabase
      .from("product_bundles")
      .select("id, name, slug, short_description, image_url, bundle_price, mrp, sort_order, valid_from, valid_to, product_bundle_items(id)")
      .eq("is_active", true)
      .eq("show_on_website", true)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true })
      .limit(6)
      .then(({ data }) => {
        const rows = (data as unknown as (FeaturedBundle & { valid_from: string | null; valid_to: string | null })[]) ?? [];
        const visible = rows.filter(
          (b) => (!b.valid_from || b.valid_from <= today) && (!b.valid_to || b.valid_to >= today),
        );
        setBundles(visible.slice(0, 4));
      });
  }, []);

  // Fetch B2B rate cards for the featured products (only for B2B customers).
  useEffect(() => {
    if (!isB2B || !profile?.id || products.length === 0) {
      setB2bRates({});
      return;
    }
    let cancelled = false;
    (async () => {
      const today = new Date().toISOString().slice(0, 10);
      const { data } = await supabase
        .from("customer_rate_cards")
        .select("product_id, rate, effective_from, effective_to")
        .eq("customer_id", profile.id)
        .eq("is_active", true)
        .in("product_id", products.map((p) => p.id));
      if (cancelled) return;
      const map: Record<string, number> = {};
      ((data ?? []) as { product_id: string; rate: number; effective_from: string | null; effective_to: string | null }[])
        .filter((r) => (!r.effective_from || r.effective_from <= today) && (!r.effective_to || r.effective_to >= today))
        .forEach((r) => { map[r.product_id] = r.rate; });
      setB2bRates(map);
    })();
    return () => {
      cancelled = true;
    };
  }, [isB2B, profile?.id, products]);

  return (
    <Layout>
      <Seo
        title="Authentic Vastu, Crystal & Feng Shui Remedies"
        description="Shop authentic Vastu remedies, healing crystals, pyramids, feng shui products, yantras and dowsing tools. Expert-curated by Prachi Fulfagar — Vastu Expert, Palmist & Astrologer. Pan-India shipping."
      />

      {/* ══ HERO ══════════════════════════════════════════════════════════════ */}
      <section className="relative flex items-center overflow-hidden bg-[#F5EDE0]">
        {/* Warm layered background */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute inset-0" style={{background:"radial-gradient(ellipse 80% 100% at 60% 40%, #EDD8BB 0%, #F5EDE0 55%, #FDF6ED 100%)"}}/>
          {/* Top-left grain texture overlay */}
          <div className="absolute inset-0 opacity-[0.03]" style={{backgroundImage:"url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E\")"}}/>
        </div>

        {/* Compass watermark — right side */}
        <div className="absolute right-0 top-1/2 -translate-y-1/2 w-[380px] h-[380px] pointer-events-none select-none opacity-70">
          <CompassRose className="w-full h-full" />
        </div>

        {/* Mandala — upper left corner */}
        <div className="absolute -left-16 -top-16 w-52 h-52 pointer-events-none select-none opacity-40">
          <MandalaRing className="w-full h-full" />
        </div>

        {/* Decorative image frame — right side */}
        <div className="absolute right-8 md:right-16 lg:right-28 top-1/2 -translate-y-1/2 hidden lg:block">
          <div className="relative">
            <div className="w-[190px] h-[230px] rounded-[22px] overflow-hidden border-[2px] border-heer-sand shadow-[0_16px_48px_rgba(192,92,50,0.16)] relative">
              <div className="w-full h-full bg-gradient-to-br from-heer-stone to-heer-sand flex items-center justify-center">
                <CompassRose className="w-28 h-28 opacity-40" />
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-heer-text/15 to-transparent"/>
            </div>
            <div className="absolute -bottom-5 -left-8 w-[96px] h-[110px] rounded-[14px] overflow-hidden border-[2px] border-white shadow-[0_6px_20px_rgba(0,0,0,0.10)]">
              <div className="w-full h-full bg-gradient-to-br from-heer-cream-alt to-heer-stone flex items-center justify-center">
                <MandalaRing className="w-12 h-12 opacity-50" />
              </div>
            </div>
            <div className="absolute -top-3 -right-3 bg-heer-terra text-white rounded-full w-12 h-12 flex flex-col items-center justify-center shadow-md">
              <span className="font-heading text-sm leading-none font-semibold">84</span>
              <span className="font-accent text-[7px] uppercase tracking-wider">Items</span>
            </div>
          </div>
        </div>

        {/* Hero content — compact */}
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14 w-full">
          <div className="max-w-[520px]">
            <div className="flex items-center gap-2.5 mb-3">
              <span className="w-5 h-px bg-heer-terra/50" />
              <span className="font-accent text-[10px] uppercase tracking-[0.25em] text-heer-terra font-medium">Vastu · Remedies · Harmony</span>
            </div>
            <h1 className="font-heading text-3xl md:text-4xl lg:text-5xl text-heer-text leading-[1.1] mb-3 tracking-tight">
              Ancient wisdom.<br />
              <em className="text-heer-terra not-italic">A balanced,</em> peaceful home.
            </h1>
            <p className="font-body text-heer-muted text-sm md:text-base leading-relaxed mb-5 max-w-[420px]">
              Hand-selected authentic Vastu remedies to restore energy, harmony and ease to every corner of your home.
            </p>

            {/* Stats row */}
            <div className="flex items-center gap-5 mb-5 divide-x divide-heer-sand">
              {[["84+", "Products"], ["500+", "Homes"], ["10+", "Yrs Expertise"]].map(([num, label]) => (
                <div key={label} className="text-center first:pl-0 pl-5">
                  <p className="font-heading text-lg text-heer-terra font-semibold leading-none">{num}</p>
                  <p className="font-accent text-[9px] text-heer-muted uppercase tracking-wider mt-0.5">{label}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Button asChild className="gap-2 font-accent text-sm tracking-wide shadow-sm shadow-heer-terra/20 h-9 px-4" data-testid="button-hero-shop">
                <Link to="/products">Explore Remedies <ArrowRight className="w-3.5 h-3.5" /></Link>
              </Button>
              <Button asChild variant="outline" className="gap-2 font-accent text-sm border-heer-terra/30 text-heer-terra hover:bg-heer-terra/5 h-9 px-4" data-testid="button-hero-guide">
                <Link to="/vastu-guide">Vastu Guide</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* ══ TRUST BAR ════════════════════════════════════════════════════════ */}
      <div className="bg-heer-terra">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex flex-wrap items-center justify-center gap-0 divide-x divide-white/20">
            {TRUST_ITEMS.map((item) => (
              <div key={item.label} className="flex items-center gap-2 px-5 py-1 text-white">
                <span className="opacity-80">{item.icon}</span>
                <span className="font-accent text-xs font-medium tracking-wide opacity-90">{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ══ SHOP BY VASTU DIRECTION ══════════════════════════════════════════
          Replaced the legacy "Our Collections" rail with the directional
          entry point — every Vastu remedy maps to a direction, so this is
          the most useful first cut for a new visitor. Cards are richer
          (compass badge + ruling deity + element) so the section earns the
          prime above-the-fold real estate. */}
      <section className="py-16 bg-heer-cream relative overflow-hidden">
        <div className="absolute right-0 top-1/2 -translate-y-1/2 w-[420px] h-[420px] pointer-events-none opacity-20">
          <CompassRose className="w-full h-full" />
        </div>
        <div className="absolute -left-20 -bottom-16 w-64 h-64 pointer-events-none opacity-25">
          <MandalaRing className="w-full h-full" />
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="text-center mb-10">
            <div className="inline-flex items-center gap-3 mb-2">
              <span className="w-8 h-px bg-heer-gold/60" />
              <span className="font-accent text-[10px] uppercase tracking-[0.22em] text-heer-gold">Browse by Direction</span>
              <span className="w-8 h-px bg-heer-gold/60" />
            </div>
            <h2 className="font-heading text-3xl text-heer-text">Shop by Vastu Direction</h2>
            <p className="font-body text-heer-muted text-sm mt-2 max-w-md mx-auto">
              Every direction governs a different aspect of life. Find the remedy that balances yours.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5" data-testid="grid-directions">
            {DIRECTIONS.map((d) => (
              <Link
                key={d.dir}
                to={`/products?direction=${encodeURIComponent(d.dir)}`}
                data-testid={`card-direction-${d.dir}`}
                className="group relative bg-white border border-heer-sand rounded-2xl px-4 py-5 text-center hover:border-heer-terra/40 hover:shadow-[0_10px_28px_rgba(192,92,50,0.10)] transition-all duration-200 overflow-hidden"
              >
                {/* Subtle terra glow that brightens on hover */}
                <div className="absolute inset-0 bg-gradient-to-br from-heer-terra/0 via-transparent to-heer-terra/0 group-hover:from-heer-terra/5 group-hover:to-heer-gold/5 transition-all duration-300 pointer-events-none" />
                <div className="relative">
                  <div className="w-11 h-11 rounded-full border border-heer-terra/25 bg-heer-cream flex items-center justify-center mx-auto mb-2.5 group-hover:bg-heer-terra group-hover:border-heer-terra group-hover:text-white transition-colors">
                    <span className="font-heading text-heer-terra text-[13px] font-semibold group-hover:text-white transition-colors">{dirAbbr(d.dir)}</span>
                  </div>
                  <p className="font-heading text-heer-text text-sm font-semibold group-hover:text-heer-terra transition-colors leading-tight">{d.dir}</p>
                  <p className="font-body text-heer-muted text-[11px] mt-0.5 leading-snug">{d.desc}</p>
                  <p className="font-accent text-[9px] uppercase tracking-wider text-heer-gold/80 mt-2">
                    {d.ruler} · {d.element}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ══ FEATURED PRODUCTS ════════════════════════════════════════════════ */}
      <section className="py-16" style={{background:"linear-gradient(180deg,#F5EFE6 0%,#FDF6ED 100%)"}}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-8">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <span className="w-6 h-px bg-heer-gold/60" />
                <span className="font-accent text-[10px] uppercase tracking-[0.22em] text-heer-gold">Handpicked for You</span>
              </div>
              <h2 className="font-heading text-3xl text-heer-text">Featured Remedies</h2>
            </div>
            <Button asChild variant="outline" size="sm" className="hidden sm:flex gap-1.5 border-heer-terra/30 text-heer-terra hover:bg-heer-terra/5 font-accent text-xs" data-testid="button-view-all-products">
              <Link to="/products">View All <ArrowRight className="w-3.5 h-3.5" /></Link>
            </Button>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {[1,2,3,4,5,6,7,8].map(i=>(
                <div key={i} className="bg-white rounded-xl border border-heer-sand animate-pulse">
                  <div className="aspect-square bg-heer-stone rounded-t-xl"/>
                  <div className="p-3 space-y-2"><div className="h-3 bg-heer-stone rounded w-3/4"/><div className="h-3 bg-heer-stone rounded w-1/2"/></div>
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="text-center py-12 bg-white/60 rounded-2xl border border-heer-sand">
              <p className="font-heading text-heer-text">Remedies arriving soon.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4" data-testid="grid-featured-products">
              {products.map(p=>(
                <ProductCard
                  key={p.id}
                  id={p.id}
                  name={p.name}
                  slug={p.product_web_meta?.slug??p.id}
                  tagline={p.product_web_meta?.tagline ?? p.short_description}
                  imageUrl={pickPrimaryImage(p.product_images, p.image_url)}
                  category={p.category}
                  subCategory={p.sub_category}
                  sellingPrice={p.selling_price}
                  vastuDirection={p.product_web_meta?.vastu_direction}
                  b2bRate={b2bRates[p.id] ?? null}
                  stockQuantity={p.stock_quantity}
                />
              ))}
            </div>
          )}

          <div className="text-center mt-6">
            <Button asChild variant="outline" className="border-heer-terra/30 text-heer-terra font-accent text-sm gap-2" data-testid="button-view-all-products-mobile">
              <Link to="/products">View All 84 Remedies <ArrowRight className="w-4 h-4" /></Link>
            </Button>
          </div>
        </div>
      </section>

      {/* ══ FEATURED COMBOS RAIL ═════════════════════════════════════════════ */}
      {bundles.length > 0 && (
        <section className="py-14 bg-gradient-to-br from-heer-terra/5 via-heer-cream-alt to-heer-stone/30 border-y border-heer-sand">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-end justify-between mb-7 flex-wrap gap-3">
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <span className="w-6 h-px bg-heer-terra/60" />
                  <span className="font-accent text-[10px] uppercase tracking-[0.22em] text-heer-terra font-semibold">Curated Combos</span>
                </div>
                <h2 className="font-heading text-3xl text-heer-text">Combo Offers</h2>
                <p className="font-body text-heer-muted text-sm mt-1">Hand-picked Vastu sets at special pricing.</p>
              </div>
              <Button asChild variant="outline" size="sm" className="border-heer-terra/30 text-heer-terra hover:bg-heer-terra/5 font-accent text-xs gap-1.5" data-testid="button-view-all-bundles">
                <Link to="/bundles">View All Combos <ArrowRight className="w-3.5 h-3.5" /></Link>
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" data-testid="grid-featured-bundles">
              {bundles.map((b) => {
                const itemCount = b.product_bundle_items?.length ?? 0;
                const savePct = b.mrp && b.mrp > b.bundle_price
                  ? Math.round(((b.mrp - b.bundle_price) / b.mrp) * 100)
                  : 0;
                return (
                  <Link
                    key={b.id}
                    to={`/bundles/${b.slug}`}
                    className="group bg-white border border-heer-sand rounded-2xl overflow-hidden hover:border-heer-terra/40 hover:shadow-[0_8px_28px_rgba(192,92,50,0.12)] transition-all"
                    data-testid={`card-featured-bundle-${b.id}`}
                  >
                    <div className="aspect-[4/3] bg-heer-stone/50 relative overflow-hidden">
                      {b.image_url ? (
                        <img src={b.image_url} alt={b.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Package className="w-10 h-10 text-heer-sand" />
                        </div>
                      )}
                      <div className="absolute top-2 left-2 flex gap-1.5 flex-wrap">
                        <span className="bg-heer-terra text-white text-[9px] font-accent font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full shadow-sm inline-flex items-center gap-1">
                          <Tag className="w-2.5 h-2.5" /> Combo · {itemCount}
                        </span>
                        {savePct > 0 && (
                          <span className="bg-heer-gold text-white text-[9px] font-accent font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full shadow-sm">
                            Save {savePct}%
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="p-3.5">
                      <h3 className="font-heading text-heer-text text-sm font-semibold leading-snug group-hover:text-heer-terra transition-colors line-clamp-2 min-h-[2.5em]">
                        {b.name}
                      </h3>
                      <div className="flex items-baseline gap-2 mt-2">
                        <p className="font-heading text-heer-terra text-base font-bold">
                          ₹{b.bundle_price.toLocaleString("en-IN")}
                        </p>
                        {b.mrp && b.mrp > b.bundle_price && (
                          <span className="font-body text-xs text-heer-muted line-through">
                            ₹{b.mrp.toLocaleString("en-IN")}
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ══ HOW IT WORKS ═════════════════════════════════════════════════════ */}
      <section className="py-16" style={{background:"#F5EDE0"}}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <div className="inline-flex items-center gap-3 mb-2">
              <span className="w-8 h-px bg-heer-gold/60" />
              <span className="font-accent text-[10px] uppercase tracking-[0.22em] text-heer-gold">Simple Process</span>
              <span className="w-8 h-px bg-heer-gold/60" />
            </div>
            <h2 className="font-heading text-3xl text-heer-text">How It Works</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {STEPS.map((s,i)=>(
              <div key={i} className="relative bg-white border border-heer-sand rounded-2xl p-6 overflow-hidden" data-testid={`card-how-${i+1}`}>
                <span className="absolute -top-2 -right-1 font-heading text-[6rem] font-bold leading-none text-heer-terra/5 select-none">{s.n}</span>
                <div className="w-9 h-9 rounded-full bg-heer-terra/10 border border-heer-terra/20 flex items-center justify-center mb-4">
                  <span className="font-heading text-heer-terra font-bold text-xs">{s.n}</span>
                </div>
                <h3 className="font-heading text-heer-text text-base font-semibold mb-2">{s.title}</h3>
                <p className="font-body text-heer-muted text-sm leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ WHY HEER — split banner ═══════════════════════════════════════════ */}
      <section className="py-16 bg-heer-cream">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-8 items-center">
            {/* Left: decorative frame */}
            <div className="relative flex justify-center">
              <div className="relative">
                <div className="w-[280px] h-[360px] rounded-[24px] bg-gradient-to-br from-heer-stone via-heer-cream-alt to-heer-sand border border-heer-sand shadow-[0_16px_48px_rgba(192,92,50,0.12)] flex items-center justify-center overflow-hidden">
                  <CompassRose className="w-56 h-56 opacity-40" />
                  <div className="absolute bottom-0 inset-x-0 h-1/3 bg-gradient-to-t from-heer-text/10 to-transparent"/>
                </div>
                {/* Floating stat card */}
                <div className="absolute -right-8 top-10 bg-white border border-heer-sand rounded-xl shadow-lg px-4 py-3 text-center w-28">
                  <p className="font-heading text-heer-terra text-2xl font-semibold">10+</p>
                  <p className="font-accent text-[9px] text-heer-muted uppercase tracking-wider">Years of Expertise</p>
                </div>
                {/* Floating badge bottom */}
                <div className="absolute -left-6 bottom-10 bg-heer-terra text-white rounded-xl shadow-lg px-4 py-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    <p className="font-accent text-xs font-medium">Vastu-Certified</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: text */}
            <div>
              <div className="flex items-center gap-3 mb-3">
                <span className="w-6 h-px bg-heer-gold/60" />
                <span className="font-accent text-[10px] uppercase tracking-[0.22em] text-heer-gold">Our Story</span>
              </div>
              <h2 className="font-heading text-3xl md:text-4xl text-heer-text mb-4 leading-tight">
                Curated with intention,<br/>guided by ancient wisdom.
              </h2>
              <p className="font-body text-heer-muted leading-relaxed mb-4 text-[15px]">
                With over a decade of experience in Vastu Shastra and energy healing, Prachi founded House of Remedies by HEER to make authentic, accessible Vastu solutions available to every home.
              </p>
              <p className="font-body text-heer-muted leading-relaxed text-[15px] mb-6">
                Each product is personally vetted for quality, authenticity, and energetic potency. Our mission — help you create a home that works <em>with</em> you, not against you.
              </p>
              <div className="grid grid-cols-2 gap-4 mb-6">
                {[
                  {icon:<Sparkles className="w-4 h-4"/>, label:"Expert-curated products"},
                  {icon:<Shield className="w-4 h-4"/>, label:"Authentic & fault-free"},
                  {icon:<Truck className="w-4 h-4"/>, label:"Pan-India shipping"},
                  {icon:<Star className="w-4 h-4"/>, label:"500+ homes served"},
                ].map(item=>(
                  <div key={item.label} className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-heer-terra/10 flex items-center justify-center text-heer-terra shrink-0">{item.icon}</div>
                    <p className="font-body text-heer-muted text-sm">{item.label}</p>
                  </div>
                ))}
              </div>
              <Button asChild variant="outline" className="gap-2 border-heer-terra/30 text-heer-terra hover:bg-heer-terra/5 font-accent text-sm" data-testid="button-vastu-guide-bio">
                <Link to="/vastu-guide">Explore Vastu Guide <ArrowRight className="w-4 h-4" /></Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* ══ CTA BANNER ═══════════════════════════════════════════════════════ */}
      <section className="bg-heer-text relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <MandalaRing className="absolute -right-20 -top-20 w-80 h-80 opacity-10" />
          <MandalaRing className="absolute -left-20 -bottom-20 w-60 h-60 opacity-8" />
        </div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 text-center">
          <p className="font-accent text-heer-gold text-xs uppercase tracking-[0.22em] mb-3">Ready to Transform Your Home?</p>
          <h2 className="font-heading text-3xl md:text-4xl text-white mb-4">Begin your Vastu journey today.</h2>
          <p className="font-body text-white/60 text-base mb-8 max-w-md mx-auto">Browse 84+ authentic remedies or get guidance directly from Prachi via WhatsApp.</p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Button asChild size="lg" className="bg-heer-terra hover:bg-heer-terra-dark text-white gap-2 font-accent text-sm shadow-lg shadow-heer-terra/30">
              <Link to="/products">Shop All Remedies <ArrowRight className="w-4 h-4" /></Link>
            </Button>
            <a href="https://wa.me/918275267680?text=Hi!%20I%20want%20guidance%20on%20Vastu%20remedies%20for%20my%20home." target="_blank" rel="noopener noreferrer">
              <Button size="lg" variant="outline" className="border-white/20 text-white hover:bg-white/10 font-accent text-sm gap-2">
                Chat on WhatsApp
              </Button>
            </a>
          </div>
        </div>
      </section>

    </Layout>
  );
}
