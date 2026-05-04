import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Package, ArrowRight, Tag } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Layout } from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";

interface BundleListing {
  id: string;
  name: string;
  slug: string;
  short_description: string | null;
  image_url: string | null;
  bundle_price: number;
  mrp: number | null;
  sort_order: number;
  product_bundle_items: { id: string }[] | null;
}

const nowIso = () => new Date().toISOString();

export default function BundlesPage() {
  const [bundles, setBundles] = useState<BundleListing[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const today = nowIso();
    supabase
      .from("product_bundles")
      .select("id, name, slug, short_description, image_url, bundle_price, mrp, sort_order, valid_from, valid_to, product_bundle_items(id)")
      .eq("is_active", true)
      .eq("show_on_website", true)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true })
      .then(({ data }) => {
        const rows = (data as unknown as (BundleListing & { valid_from: string | null; valid_to: string | null })[]) ?? [];
        const visible = rows.filter(
          (b) => (!b.valid_from || b.valid_from <= today) && (!b.valid_to || b.valid_to >= today),
        );
        setBundles(visible);
        setLoading(false);
      });
  }, []);

  return (
    <Layout>
      {/* Header banner */}
      <div className="bg-gradient-to-br from-heer-stone via-heer-cream-alt to-heer-cream border-b border-heer-sand">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7">
          <nav className="flex items-center gap-1.5 mb-2 font-body text-xs text-heer-muted">
            <Link to="/" className="hover:text-heer-terra transition-colors">Home</Link>
            <span>/</span>
            <span className="text-heer-text font-medium">Combo Offers</span>
          </nav>
          <p className="font-accent text-heer-gold text-[10px] uppercase tracking-[0.22em] mb-1 font-medium">Curated Sets</p>
          <h1 className="font-heading text-2xl md:text-3xl text-heer-text">Combo Offers</h1>
          <p className="font-body text-heer-muted text-sm mt-1 max-w-xl">
            Hand-picked Vastu sets — each combo bundles the right remedies together at a special price.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-2xl border border-heer-sand animate-pulse">
                <div className="aspect-[4/3] bg-heer-stone rounded-t-2xl" />
                <div className="p-4 space-y-2">
                  <div className="h-4 bg-heer-stone rounded w-3/4" />
                  <div className="h-3 bg-heer-stone rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : bundles.length === 0 ? (
          <div className="text-center py-20 bg-white border border-heer-sand rounded-2xl">
            <Package className="w-12 h-12 text-heer-sand mx-auto mb-3" />
            <h2 className="font-heading text-heer-text text-xl mb-1">No combos available right now</h2>
            <p className="font-body text-heer-muted text-sm mb-5">Curated bundles are coming soon. Browse our individual remedies meanwhile.</p>
            <Button asChild variant="outline">
              <Link to="/products">Browse Products</Link>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5" data-testid="grid-bundles">
            {bundles.map((b) => {
              const itemCount = b.product_bundle_items?.length ?? 0;
              const savePct =
                b.mrp && b.mrp > b.bundle_price
                  ? Math.round(((b.mrp - b.bundle_price) / b.mrp) * 100)
                  : 0;
              return (
                <Link
                  key={b.id}
                  to={`/bundles/${b.slug}`}
                  className="group bg-white border border-heer-sand rounded-2xl overflow-hidden hover:border-heer-terra/40 hover:shadow-[0_8px_32px_rgba(192,92,50,0.10)] transition-all"
                  data-testid={`card-bundle-${b.id}`}
                >
                  <div className="aspect-[4/3] bg-heer-stone/50 relative overflow-hidden">
                    {b.image_url ? (
                      <img src={b.image_url} alt={b.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Package className="w-12 h-12 text-heer-sand" />
                      </div>
                    )}
                    <div className="absolute top-3 left-3">
                      <span className="bg-heer-terra text-white text-[10px] font-accent font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full shadow-sm">
                        Combo · {itemCount} item{itemCount === 1 ? "" : "s"}
                      </span>
                    </div>
                    {savePct > 0 && (
                      <div className="absolute top-3 right-3">
                        <span className="bg-heer-gold text-white text-[10px] font-accent font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full shadow-sm">
                          Save {savePct}%
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="font-heading text-heer-text text-base font-semibold leading-snug group-hover:text-heer-terra transition-colors" data-testid={`text-bundle-name-${b.id}`}>
                      {b.name}
                    </h3>
                    {b.short_description && (
                      <p className="font-body text-heer-muted text-xs mt-1 line-clamp-2">
                        {b.short_description}
                      </p>
                    )}
                    <div className="flex items-baseline gap-2 mt-3">
                      <p className="font-heading text-heer-terra text-xl font-bold" data-testid={`text-bundle-price-${b.id}`}>
                        ₹{b.bundle_price.toLocaleString("en-IN")}
                      </p>
                      {b.mrp && b.mrp > b.bundle_price && (
                        <span className="font-body text-sm text-heer-muted line-through">
                          ₹{b.mrp.toLocaleString("en-IN")}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 mt-3 text-heer-terra font-accent text-xs font-medium">
                      <Tag className="w-3 h-3" /> View combo <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </Layout>
  );
}
