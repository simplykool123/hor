import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, ShoppingCart, Zap, Package, ChevronRight, CheckCircle, Tag } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useShoppingMode } from "@/context/ShoppingModeContext";
import { useCart } from "@/context/CartContext";
import { Layout } from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";

interface BundleDetail {
  id: string;
  name: string;
  slug: string;
  short_description: string | null;
  description: string | null;
  image_url: string | null;
  bundle_price: number;
  mrp: number | null;
  is_active: boolean;
  show_on_website: boolean;
  valid_from: string | null;
  valid_to: string | null;
}

interface BundleItem {
  id: string;
  product_id: string;
  quantity: number;
  sort_order: number;
  products: {
    id: string;
    name: string;
    selling_price: number | null;
    unit: string | null;
    image_url: string | null;
    short_description: string | null;
    product_web_meta: { slug: string } | null;
    product_images: { url: string; is_primary: boolean; sort_order: number }[] | null;
  };
}

function pickImage(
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

export default function BundleDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { isShoppingMode } = useShoppingMode();
  const { addItem, openCart } = useCart();

  const [bundle, setBundle] = useState<BundleDetail | null>(null);
  const [items, setItems] = useState<BundleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    async function load() {
      setLoading(true);
      const { data: b } = await supabase
        .from("product_bundles")
        .select("id, name, slug, short_description, description, image_url, bundle_price, mrp, is_active, show_on_website, valid_from, valid_to")
        .eq("slug", slug!)
        .eq("is_active", true)
        .eq("show_on_website", true)
        .maybeSingle();

      const today = new Date().toISOString();
      const bundleRow = b as unknown as BundleDetail | null;
      if (!bundleRow) {
        if (!cancelled) {
          setBundle(null);
          setLoading(false);
        }
        return;
      }
      if ((bundleRow.valid_from && bundleRow.valid_from > today) || (bundleRow.valid_to && bundleRow.valid_to < today)) {
        if (!cancelled) {
          setBundle(null);
          setLoading(false);
        }
        return;
      }

      const { data: itemsData } = await supabase
        .from("product_bundle_items")
        .select(`id, product_id, quantity, sort_order,
                 products!inner(id, name, selling_price, unit, image_url, short_description,
                                product_web_meta(slug),
                                product_images(url, is_primary, sort_order))`)
        .eq("bundle_id", bundleRow.id)
        .order("sort_order", { ascending: true });

      if (cancelled) return;
      setBundle(bundleRow);
      setItems((itemsData as unknown as BundleItem[]) ?? []);
      setLoading(false);
    }
    load();
    return () => { cancelled = true; };
  }, [slug]);

  if (loading) {
    return (
      <Layout>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid lg:grid-cols-2 gap-8">
            <div className="aspect-square bg-heer-stone rounded-2xl animate-pulse" />
            <div className="space-y-4">
              <div className="h-8 bg-heer-stone rounded w-2/3" />
              <div className="h-5 bg-heer-stone rounded w-1/2" />
              <div className="h-32 bg-heer-stone rounded" />
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  if (!bundle) {
    return (
      <Layout>
        <div className="min-h-[60vh] flex items-center justify-center text-center px-4">
          <div>
            <h2 className="font-heading text-2xl text-heer-text mb-2">Combo Not Found</h2>
            <p className="font-body text-heer-muted mb-5">This combo may have ended or is no longer available.</p>
            <Button asChild variant="outline">
              <Link to="/bundles">Browse All Combos</Link>
            </Button>
          </div>
        </div>
      </Layout>
    );
  }

  const savePct = bundle.mrp && bundle.mrp > bundle.bundle_price
    ? Math.round(((bundle.mrp - bundle.bundle_price) / bundle.mrp) * 100)
    : 0;
  const itemsValueSum = items.reduce(
    (sum, it) => sum + (it.products.selling_price ?? 0) * it.quantity,
    0,
  );
  const computedSave = !bundle.mrp && itemsValueSum > bundle.bundle_price
    ? Math.round(((itemsValueSum - bundle.bundle_price) / itemsValueSum) * 100)
    : 0;
  const displaySavePct = savePct || computedSave;
  const displayMrp = bundle.mrp && bundle.mrp > bundle.bundle_price ? bundle.mrp : (computedSave > 0 ? itemsValueSum : null);

  function handleAdd(navigateToCart: boolean) {
    if (!bundle) return;
    addItem(
      {
        kind: "bundle",
        id: bundle.id,
        name: bundle.name,
        imageUrl: bundle.image_url,
        unit: null,
        unitPrice: bundle.bundle_price,
        slug: bundle.slug,
        bundleItems: items.map((it) => ({
          product_id: it.product_id,
          product_name: it.products.name,
          quantity: it.quantity,
        })),
      },
      1,
    );
    if (navigateToCart) {
      openCart();
    } else {
      setAdded(true);
      setTimeout(() => setAdded(false), 1500);
    }
  }

  return (
    <Layout>
      <div className="bg-heer-cream min-h-screen">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <nav className="flex items-center gap-1.5 mb-5 font-body text-xs text-heer-muted">
            <Link to="/" className="hover:text-heer-terra transition-colors">Home</Link>
            <ChevronRight className="w-3 h-3" />
            <Link to="/bundles" className="hover:text-heer-terra transition-colors">Combos</Link>
            <ChevronRight className="w-3 h-3" />
            <span className="text-heer-text font-medium truncate max-w-[200px]">{bundle.name}</span>
          </nav>

          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-1.5 font-accent text-xs text-heer-muted hover:text-heer-terra transition-colors mb-5"
            data-testid="button-back"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </button>

          <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 mb-10">
            {/* Image */}
            <div className="bg-white rounded-2xl border border-heer-sand overflow-hidden shadow-sm">
              <div className="aspect-square">
                {bundle.image_url ? (
                  <img src={bundle.image_url} alt={bundle.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-heer-stone/40">
                    <Package className="w-20 h-20 text-heer-sand" />
                  </div>
                )}
              </div>
            </div>

            {/* Details */}
            <div className="space-y-5">
              <div>
                <span className="inline-flex items-center gap-1 bg-heer-terra text-white text-[10px] font-accent font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full mb-3">
                  <Tag className="w-2.5 h-2.5" /> Combo Offer
                </span>
                <h1 className="font-heading text-2xl md:text-3xl text-heer-text leading-tight tracking-tight" data-testid="text-bundle-name">
                  {bundle.name}
                </h1>
                {bundle.short_description && (
                  <p className="font-body text-heer-muted text-sm mt-2 leading-relaxed italic">"{bundle.short_description}"</p>
                )}
              </div>

              {/* Price */}
              <div className="bg-gradient-to-br from-white via-heer-cream-alt to-heer-stone/40 border border-heer-sand rounded-2xl p-5 shadow-sm">
                <p className="font-accent text-[10px] uppercase tracking-wider text-heer-muted mb-1">Combo Price</p>
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="font-heading text-3xl text-heer-terra font-bold" data-testid="text-bundle-price">
                    ₹{bundle.bundle_price.toLocaleString("en-IN")}
                  </span>
                  {displayMrp && (
                    <>
                      <span className="font-body text-base text-heer-muted line-through">
                        ₹{displayMrp.toLocaleString("en-IN")}
                      </span>
                      {displaySavePct > 0 && (
                        <span className="font-accent text-[10px] uppercase tracking-wider bg-heer-gold/15 text-heer-gold px-2 py-0.5 rounded-full font-semibold">
                          Save {displaySavePct}%
                        </span>
                      )}
                    </>
                  )}
                  <span className="font-body text-xs text-heer-muted">incl. of all taxes</span>
                </div>
              </div>

              {/* CTA */}
              {isShoppingMode && (
                <div className="grid grid-cols-2 gap-2.5">
                  <Button
                    size="lg"
                    variant="outline"
                    onClick={() => handleAdd(false)}
                    className="gap-2 border-heer-terra/40 text-heer-terra hover:bg-heer-terra/5 font-accent text-sm"
                    data-testid="button-add-bundle"
                  >
                    <ShoppingCart className="w-4 h-4" />
                    {added ? "Added!" : "Add Combo"}
                  </Button>
                  <Button
                    size="lg"
                    onClick={() => handleAdd(true)}
                    className="gap-2 bg-heer-terra hover:bg-heer-terra-dark text-white font-accent text-sm shadow-md shadow-orange-500/20"
                    data-testid="button-buy-bundle"
                  >
                    <Zap className="w-4 h-4" /> Buy Combo
                  </Button>
                </div>
              )}

              {/* Bundle contents */}
              <div className="bg-white border border-heer-sand rounded-2xl p-5">
                <h3 className="font-heading text-base text-heer-text font-semibold mb-3 flex items-center gap-2">
                  <Package className="w-4 h-4 text-heer-terra" />
                  What's inside ({items.length} item{items.length === 1 ? "" : "s"})
                </h3>
                <ul className="divide-y divide-heer-sand/60" data-testid="list-bundle-items">
                  {items.map((it) => {
                    const img = pickImage(it.products.product_images, it.products.image_url);
                    const productSlug = it.products.product_web_meta?.slug ?? it.products.id;
                    return (
                      <li key={it.id} className="py-3 flex items-center gap-3" data-testid={`bundle-item-${it.product_id}`}>
                        <Link
                          to={`/products/${productSlug}`}
                          className="w-14 h-14 shrink-0 rounded-lg overflow-hidden bg-heer-stone/60 border border-heer-sand"
                        >
                          {img ? (
                            <img src={img} alt={it.products.name} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Package className="w-5 h-5 text-heer-sand" />
                            </div>
                          )}
                        </Link>
                        <div className="flex-1 min-w-0">
                          <Link
                            to={`/products/${productSlug}`}
                            className="font-accent text-sm text-heer-text font-medium leading-snug line-clamp-2 hover:text-heer-terra"
                          >
                            {it.products.name}
                          </Link>
                          {it.products.short_description && (
                            <p className="font-body text-xs text-heer-muted line-clamp-1 mt-0.5">
                              {it.products.short_description}
                            </p>
                          )}
                        </div>
                        <span className="font-accent text-xs text-heer-muted font-medium shrink-0">
                          × {it.quantity}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                {items.length === 0 && (
                  <p className="font-body text-sm text-heer-muted italic">No items in this combo yet.</p>
                )}
              </div>
            </div>
          </div>

          {/* Description */}
          {bundle.description && (
            <div className="bg-white border border-heer-sand rounded-2xl p-6 md:p-8 mb-10">
              <div className="flex items-center gap-2 mb-3">
                <CheckCircle className="w-4 h-4 text-heer-terra" />
                <h3 className="font-heading text-lg text-heer-text font-semibold">About this Combo</h3>
              </div>
              <p className="font-body text-heer-text/80 leading-relaxed text-[15px] whitespace-pre-line">{bundle.description}</p>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
