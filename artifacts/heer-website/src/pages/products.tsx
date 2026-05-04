import { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Search, SlidersHorizontal, X, ChevronDown, ChevronUp } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { Layout } from "@/components/layout/Layout";
import { ProductCard } from "@/components/shared/ProductCard";
import { Seo } from "@/components/shared/Seo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useTaxonomy, liveSubsForMains } from "@/lib/use-taxonomy";
import { cn } from "@/lib/utils";

interface Product {
  id: string;
  name: string;
  selling_price: number | null;
  category: string | null;
  sub_category: string | null;
  image_url: string | null;
  short_description: string | null;
  stock_quantity: number | null;
  created_at: string | null;
  product_web_meta: {
    slug: string;
    tagline: string | null;
    vastu_direction: string[] | null;
    vastu_benefit: string[] | null;
  } | null;
  product_images: { url: string; is_primary: boolean; sort_order: number }[] | null;
  product_variants: { selling_price: number | null; stock_quantity: number | null; is_active: boolean }[] | null;
}

// Compute the lowest in-stock active-variant price; returns null when the
// product has no usable variants. Drives the "From ₹X" pill on cards.
function variantPriceFrom(p: Product): number | null {
  const vs = p.product_variants ?? [];
  if (vs.length === 0) return null;
  const usable = vs
    .filter((v) => v.is_active)
    .filter((v) => typeof v.selling_price === "number" && v.selling_price > 0)
    .filter((v) => typeof v.stock_quantity !== "number" || v.stock_quantity > 0)
    .map((v) => v.selling_price as number);
  if (usable.length === 0) return null;
  return Math.min(...usable);
}

// Effective stock signal for a card: when a product has variants, parent
// stock_quantity is meaningless (the warehouse is at the variant level).
// Returns null ("not tracked", no badge) if any active variant is in stock,
// 0 if every active variant is out, otherwise falls back to parent stock.
function effectiveStock(p: Product): number | null {
  const vs = (p.product_variants ?? []).filter((v) => v.is_active);
  if (vs.length === 0) return p.stock_quantity;
  const anyInStock = vs.some(
    (v) => typeof v.stock_quantity !== "number" || v.stock_quantity > 0,
  );
  return anyInStock ? null : 0;
}

type SortKey = "featured" | "name-asc" | "name-desc" | "price-asc" | "price-desc" | "newest";

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "name-asc", label: "Name: A → Z" },
  { value: "name-desc", label: "Name: Z → A" },
  { value: "price-asc", label: "Price: Low → High" },
  { value: "price-desc", label: "Price: High → Low" },
  { value: "newest", label: "Newest First" },
];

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

const DIRECTIONS = ["North", "North-East", "East", "South-East", "South", "South-West", "West", "North-West"];
const BENEFITS = ["Wealth", "Health", "Relationships", "Career", "Peace", "Protection", "Creativity", "Spiritual Growth"];

function FilterSection({
  title,
  children,
  defaultOpen = true,
}: {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-heer-lavender-dark pb-4 mb-4">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center justify-between w-full font-accent text-sm font-semibold text-heer-text mb-3"
        data-testid={`button-filter-toggle-${title.toLowerCase()}`}
      >
        {title}
        {open ? <ChevronUp className="w-4 h-4 text-heer-muted" /> : <ChevronDown className="w-4 h-4 text-heer-muted" />}
      </button>
      {open && <div className="space-y-2">{children}</div>}
    </div>
  );
}

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { profile } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [b2bRates, setB2bRates] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState(searchParams.get("q") ?? "");

  const isB2B = profile?.category === "B2B";

  const selectedCategories = searchParams.getAll("category");
  const selectedSubCategories = searchParams.getAll("sub_category");
  const selectedDirections = searchParams.getAll("direction");
  const selectedBenefits = searchParams.getAll("benefit");
  const sort = (searchParams.get("sort") as SortKey | null) ?? "featured";
  const minPriceRaw = searchParams.get("min") ?? "";
  const maxPriceRaw = searchParams.get("max") ?? "";
  const minPrice = minPriceRaw ? Number(minPriceRaw) : null;
  const maxPrice = maxPriceRaw ? Number(maxPriceRaw) : null;

  const updateFilter = useCallback(
    (key: string, value: string, checked: boolean) => {
      const current = searchParams.getAll(key);
      const updated = checked ? [...current, value] : current.filter((v) => v !== value);
      const newParams = new URLSearchParams(searchParams);
      newParams.delete(key);
      updated.forEach((v) => newParams.append(key, v));
      setSearchParams(newParams, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const clearFilters = useCallback(() => {
    setSearchParams({}, { replace: true });
    setSearch("");
  }, [setSearchParams]);

  const hasFilters =
    selectedCategories.length > 0 ||
    selectedSubCategories.length > 0 ||
    selectedDirections.length > 0 ||
    selectedBenefits.length > 0 ||
    search.trim().length > 0 ||
    minPrice != null ||
    maxPrice != null;

  const setSingleParam = useCallback(
    (key: string, value: string | null) => {
      const np = new URLSearchParams(searchParams);
      if (value && value.length > 0) np.set(key, value);
      else np.delete(key);
      setSearchParams(np, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  useEffect(() => {
    async function fetchProducts() {
      setLoading(true);
      let query = supabase
        .from("products")
        .select(`id, name, selling_price, category, sub_category, image_url, short_description, stock_quantity, created_at,
                 product_web_meta(slug, tagline, vastu_direction, vastu_benefit),
                 product_images(url, is_primary, sort_order),
                 product_variants(selling_price, stock_quantity, is_active)`)
        .eq("is_active", true)
        .eq("show_on_website", true);

      if (selectedCategories.length > 0) {
        query = query.in("category", selectedCategories);
      }

      if (selectedSubCategories.length > 0) {
        query = query.in("sub_category", selectedSubCategories);
      }

      if (search.trim()) {
        query = query.ilike("name", `%${search.trim()}%`);
      }

      const { data } = await query.order("name");
      let filtered = (data as unknown as Product[]) ?? [];

      if (selectedDirections.length > 0) {
        filtered = filtered.filter((p) =>
          p.product_web_meta?.vastu_direction?.some((d) => selectedDirections.includes(d))
        );
      }

      if (selectedBenefits.length > 0) {
        filtered = filtered.filter((p) =>
          p.product_web_meta?.vastu_benefit?.some((b) => selectedBenefits.includes(b))
        );
      }

      setProducts(filtered);
      setLoading(false);
    }
    fetchProducts();
  }, [searchParams.toString(), search]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch B2B rate cards for the visible products (only for B2B customers).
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

  const activeFilterCount =
    selectedCategories.length +
    selectedSubCategories.length +
    selectedDirections.length +
    selectedBenefits.length +
    (minPrice != null ? 1 : 0) +
    (maxPrice != null ? 1 : 0);

  // Sub-category facet — only show subs that belong to the currently
  // selected main(s). When no main is selected, show ALL subs across the
  // taxonomy so power users can still drill in. Sourced LIVE from the DB
  // via useTaxonomy() so ERP edits propagate without code changes.
  const subCategoryOptions = useMemo(
    () => liveSubsForMains(taxonomy, selectedCategories).map((s) => s.label),
    [taxonomy, selectedCategories],
  );

  // Apply price filter + sort client-side using the effective price (B2B rate
  // when present, otherwise selling_price; falls back to min variant price
  // for parent products that don't carry their own price).
  const visibleProducts = useMemo(() => {
    const effectivePrice = (p: Product) => {
      const r = b2bRates[p.id];
      if (typeof r === "number" && r > 0) return r;
      if (typeof p.selling_price === "number" && p.selling_price > 0) return p.selling_price;
      return variantPriceFrom(p);
    };
    let list = products.slice();
    if (minPrice != null || maxPrice != null) {
      list = list.filter((p) => {
        const ep = effectivePrice(p);
        if (ep == null) return false;
        if (minPrice != null && ep < minPrice) return false;
        if (maxPrice != null && ep > maxPrice) return false;
        return true;
      });
    }
    const stockRank = (p: Product) => {
      const es = effectiveStock(p);
      return typeof es === "number" && es <= 0 ? 1 : 0;
    };
    list.sort((a, b) => {
      // Always push out-of-stock to the bottom regardless of sort key.
      const sa = stockRank(a), sb = stockRank(b);
      if (sa !== sb) return sa - sb;
      switch (sort) {
        case "name-asc": return a.name.localeCompare(b.name);
        case "name-desc": return b.name.localeCompare(a.name);
        case "price-asc": {
          const pa = effectivePrice(a) ?? Number.POSITIVE_INFINITY;
          const pb = effectivePrice(b) ?? Number.POSITIVE_INFINITY;
          return pa - pb;
        }
        case "price-desc": {
          const pa = effectivePrice(a) ?? Number.NEGATIVE_INFINITY;
          const pb = effectivePrice(b) ?? Number.NEGATIVE_INFINITY;
          return pb - pa;
        }
        case "newest": {
          const ta = a.created_at ? Date.parse(a.created_at) : 0;
          const tb = b.created_at ? Date.parse(b.created_at) : 0;
          return tb - ta;
        }
        case "featured":
        default:
          return a.name.localeCompare(b.name);
      }
    });
    return list;
  }, [products, b2bRates, sort, minPrice, maxPrice]);

  function Sidebar() {
    return (
      <div className="space-y-0">
        <FilterSection title="Category">
          {CATEGORIES.map((cat) => (
            <div key={cat} className="flex items-center gap-2">
              <Checkbox
                id={`cat-${cat}`}
                checked={selectedCategories.includes(cat)}
                onCheckedChange={(c) => updateFilter("category", cat, !!c)}
                data-testid={`checkbox-category-${cat.toLowerCase().replace(/\s+/g, "-")}`}
              />
              <Label htmlFor={`cat-${cat}`} className="font-body text-sm font-normal cursor-pointer">
                {cat}
              </Label>
            </div>
          ))}
        </FilterSection>

        {subCategoryOptions.length > 0 && (
          <FilterSection
            title={selectedCategories.length > 0 ? "Sub-Category" : "All Sub-Categories"}
            defaultOpen={selectedCategories.length > 0}
          >
            <div className="max-h-64 overflow-y-auto pr-1 space-y-2">
              {subCategoryOptions.map((sub) => (
                <div key={sub} className="flex items-start gap-2">
                  <Checkbox
                    id={`sub-${sub}`}
                    checked={selectedSubCategories.includes(sub)}
                    onCheckedChange={(c) => updateFilter("sub_category", sub, !!c)}
                    data-testid={`checkbox-sub-${sub.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                    className="mt-0.5"
                  />
                  <Label htmlFor={`sub-${sub}`} className="font-body text-[13px] font-normal cursor-pointer leading-snug">
                    {sub}
                  </Label>
                </div>
              ))}
            </div>
          </FilterSection>
        )}

        <FilterSection title="Vastu Direction">
          {DIRECTIONS.map((dir) => (
            <div key={dir} className="flex items-center gap-2">
              <Checkbox
                id={`dir-${dir}`}
                checked={selectedDirections.includes(dir)}
                onCheckedChange={(c) => updateFilter("direction", dir, !!c)}
                data-testid={`checkbox-direction-${dir.toLowerCase().replace("-", "")}`}
              />
              <Label htmlFor={`dir-${dir}`} className="font-body text-sm font-normal cursor-pointer">
                {dir}
              </Label>
            </div>
          ))}
        </FilterSection>

        <FilterSection title="Price (₹)" defaultOpen={true}>
          <div className="grid grid-cols-2 gap-2">
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="Min"
              value={minPriceRaw}
              onChange={(e) => setSingleParam("min", e.target.value ? String(Math.max(0, Number(e.target.value))) : null)}
              className="h-9 text-sm"
              data-testid="input-price-min"
            />
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="Max"
              value={maxPriceRaw}
              onChange={(e) => setSingleParam("max", e.target.value ? String(Math.max(0, Number(e.target.value))) : null)}
              className="h-9 text-sm"
              data-testid="input-price-max"
            />
          </div>
        </FilterSection>

        <FilterSection title="Benefit" defaultOpen={false}>
          {BENEFITS.map((ben) => (
            <div key={ben} className="flex items-center gap-2">
              <Checkbox
                id={`ben-${ben}`}
                checked={selectedBenefits.includes(ben)}
                onCheckedChange={(c) => updateFilter("benefit", ben, !!c)}
                data-testid={`checkbox-benefit-${ben.toLowerCase()}`}
              />
              <Label htmlFor={`ben-${ben}`} className="font-body text-sm font-normal cursor-pointer">
                {ben}
              </Label>
            </div>
          ))}
        </FilterSection>

        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={clearFilters}
            className="text-red-600 hover:text-red-700 hover:bg-red-50 w-full gap-2"
            data-testid="button-clear-filters"
          >
            <X className="w-4 h-4" /> Clear All Filters
          </Button>
        )}
      </div>
    );
  }

  // Compose Seo title/description from active filters so each filtered view
  // gets a unique, indexable, share-friendly meta block.
  const headingTitle =
    selectedSubCategories.length === 1 ? selectedSubCategories[0] :
    selectedCategories.length === 1 ? selectedCategories[0] :
    selectedDirections.length === 1 ? `${selectedDirections[0]} Direction Remedies` :
    "All Vastu Remedies";

  const seoTitle =
    selectedSubCategories.length === 1 ? `Buy ${selectedSubCategories[0]} Online`
    : selectedCategories.length === 1 ? `${selectedCategories[0]} — Authentic Vastu & Healing`
    : "Shop All Vastu Remedies, Crystals, Pyramids & Yantras";

  const seoDesc =
    selectedSubCategories.length === 1
      ? `Browse our ${selectedSubCategories[0]} collection. Authentic, energised, hand-picked by Prachi Fulfagar with pan-India shipping.`
      : selectedCategories.length === 1
      ? `Explore authentic ${selectedCategories[0].toLowerCase()} for home, office and personal energy correction. Curated & energised by Prachi.`
      : null;

  // Canonical strategy: only the "clean" single-facet views are canonical to
  // themselves. Multi-select, sort, price, search, etc. canonicalize to the
  // closest clean view (or /products) so Google doesn't index every combo.
  const canonicalPath = (() => {
    if (selectedCategories.length === 1 && selectedSubCategories.length === 1) {
      return `/products?category=${encodeURIComponent(selectedCategories[0])}&sub_category=${encodeURIComponent(selectedSubCategories[0])}`;
    }
    if (selectedCategories.length === 1 && selectedSubCategories.length === 0) {
      return `/products?category=${encodeURIComponent(selectedCategories[0])}`;
    }
    return "/products";
  })();

  // ItemList JSON-LD for the visible grid — improves SERP rich results.
  const itemListJsonLd = visibleProducts.length > 0 ? {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: visibleProducts.slice(0, 24).map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${typeof window !== "undefined" ? window.location.origin : ""}/products/${p.product_web_meta?.slug ?? p.id}`,
      name: p.name,
    })),
  } : undefined;

  return (
    <Layout>
      <Seo
        title={seoTitle}
        description={seoDesc}
        type="website"
        canonical={canonicalPath}
        jsonLd={itemListJsonLd}
      />
      {/* ── Compact page header banner ─────────────────────────────────── */}
      <div className="bg-gradient-to-br from-heer-stone via-heer-cream-alt to-heer-cream border-b border-heer-sand">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7">
          <nav className="flex items-center gap-1.5 mb-2 font-body text-xs text-heer-muted">
            <Link to="/" className="hover:text-heer-terra transition-colors">Home</Link>
            <span>/</span>
            <Link to="/products" className="hover:text-heer-terra transition-colors">Products</Link>
            {selectedCategories.length === 1 && (
              <>
                <span>/</span>
                <span className="text-heer-text font-medium">{selectedCategories[0]}</span>
              </>
            )}
            {selectedSubCategories.length === 1 && (
              <>
                <span>/</span>
                <span className="text-heer-text font-medium truncate max-w-[180px]">{selectedSubCategories[0]}</span>
              </>
            )}
          </nav>
          <p className="font-accent text-heer-gold text-[10px] uppercase tracking-[0.22em] mb-1 font-medium">Our Collection</p>
          <h1 className="font-heading text-2xl md:text-3xl text-heer-text">
            {headingTitle}
          </h1>
          <p className="font-body text-heer-muted text-sm mt-1">Authentic remedies, expert-curated by Prachi.</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">

        {/* Search + Mobile filter toggle */}
        <div className="flex gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-heer-muted" />
            <Input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                const np = new URLSearchParams(searchParams);
                if (e.target.value) np.set("q", e.target.value);
                else np.delete("q");
                setSearchParams(np, { replace: true });
              }}
              placeholder="Search products..."
              className="pl-9"
              data-testid="input-search"
            />
          </div>
          <Button
            variant="outline"
            className="md:hidden gap-2 shrink-0"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            data-testid="button-toggle-sidebar"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters
            {activeFilterCount > 0 && (
              <span className="bg-heer-violet text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </Button>
        </div>

        {/* Active filter badges */}
        {activeFilterCount > 0 && (
          <div className="flex flex-wrap gap-2 mb-5">
            {selectedCategories.map((c) => (
              <Badge key={c} variant="secondary" className="gap-1 cursor-pointer pr-1">
                {c}
                <button onClick={() => updateFilter("category", c, false)} data-testid={`badge-remove-category-${c}`}>
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            ))}
            {selectedSubCategories.map((s) => (
              <Badge key={s} variant="outline" className="gap-1 cursor-pointer pr-1 border-heer-terra/35 text-heer-terra">
                {s}
                <button onClick={() => updateFilter("sub_category", s, false)} data-testid={`badge-remove-sub-${s}`}>
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            ))}
            {selectedDirections.map((d) => (
              <Badge key={d} variant="gold" className="gap-1 cursor-pointer pr-1">
                {d}
                <button onClick={() => updateFilter("direction", d, false)} data-testid={`badge-remove-direction-${d}`}>
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            ))}
            {selectedBenefits.map((b) => (
              <Badge key={b} variant="outline" className="gap-1 cursor-pointer pr-1">
                {b}
                <button onClick={() => updateFilter("benefit", b, false)} data-testid={`badge-remove-benefit-${b}`}>
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}

        <div className="flex gap-8">
          {/* Desktop Sidebar */}
          <aside className="hidden md:block w-56 shrink-0" data-testid="sidebar-filters">
            <Sidebar />
          </aside>

          {/* Mobile Sidebar */}
          {sidebarOpen && (
            <div className="md:hidden fixed inset-0 z-50 bg-black/40" onClick={() => setSidebarOpen(false)}>
              <div
                className="absolute left-0 top-0 bottom-0 w-72 bg-white p-5 overflow-y-auto shadow-xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between mb-5">
                  <h3 className="font-heading text-lg">Filters</h3>
                  <button onClick={() => setSidebarOpen(false)}>
                    <X className="w-5 h-5 text-heer-muted" />
                  </button>
                </div>
                <Sidebar />
              </div>
            </div>
          )}

          {/* Product Grid */}
          <div className="flex-1 min-w-0">
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div
                    key={i}
                    className="bg-white rounded-2xl border border-heer-lavender-dark animate-pulse"
                    data-testid={`skeleton-product-${i}`}
                  >
                    <div className="aspect-square bg-heer-lavender/40 rounded-t-2xl" />
                    <div className="p-4 space-y-2">
                      <div className="h-4 bg-heer-lavender/40 rounded w-3/4" />
                      <div className="h-3 bg-heer-lavender/40 rounded w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="text-center py-20" data-testid="text-no-products">
                <p className="font-heading text-2xl text-heer-text mb-2">No products found</p>
                <p className="font-body text-heer-muted mb-5">Try adjusting your filters or search terms.</p>
                {hasFilters && (
                  <Button variant="outline" onClick={clearFilters} data-testid="button-clear-filters-empty">
                    Clear Filters
                  </Button>
                )}
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
                  <p className="font-body text-heer-muted text-sm" data-testid="text-product-count">
                    {visibleProducts.length} product{visibleProducts.length !== 1 ? "s" : ""} found
                  </p>
                  <div className="flex items-center gap-2">
                    <label htmlFor="sort-select" className="font-accent text-[11px] uppercase tracking-wider text-heer-muted hidden sm:inline">
                      Sort by
                    </label>
                    <select
                      id="sort-select"
                      value={sort}
                      onChange={(e) => setSingleParam("sort", e.target.value === "featured" ? null : e.target.value)}
                      className="h-9 px-3 pr-8 rounded-md border border-heer-sand bg-white text-sm font-body text-heer-text focus:outline-none focus:ring-2 focus:ring-heer-terra/30 focus:border-heer-terra/40 cursor-pointer"
                      data-testid="select-sort"
                    >
                      {SORT_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value} data-testid={`option-sort-${o.value}`}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {visibleProducts.length === 0 ? (
                  <div className="text-center py-20" data-testid="text-no-products-after-filter">
                    <p className="font-heading text-2xl text-heer-text mb-2">No products match those filters</p>
                    <p className="font-body text-heer-muted mb-5">Try widening your price range or clearing some filters.</p>
                    <Button variant="outline" onClick={clearFilters}>Clear Filters</Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4" data-testid="grid-products">
                    {visibleProducts.map((p) => {
                      const pf = variantPriceFrom(p);
                      return (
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
                          b2bRate={b2bRates[p.id] ?? null}
                          stockQuantity={effectiveStock(p)}
                          priceFrom={pf}
                          hasVariants={(p.product_variants?.length ?? 0) > 0}
                        />
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
