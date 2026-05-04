import { Link } from "react-router-dom";
import { Heart, Trash2, Package, ShoppingCart } from "lucide-react";
import { useWishlist } from "@/context/WishlistContext";
import { useShoppingMode } from "@/context/ShoppingModeContext";
import { useCart } from "@/context/CartContext";
import { Layout } from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";

export default function WishlistPage() {
  const { items, remove, clear } = useWishlist();
  const { isShoppingMode } = useShoppingMode();
  const { addItem, openCart } = useCart();

  return (
    <Layout>
      <div className="bg-heer-cream min-h-screen">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex items-end justify-between mb-6 flex-wrap gap-3">
            <div>
              <p className="font-accent text-heer-gold text-[10px] uppercase tracking-[0.22em] font-medium mb-1">Saved for you</p>
              <h1 className="font-heading text-3xl text-heer-text">My Wishlist</h1>
              <p className="font-body text-heer-muted text-sm mt-1">
                {items.length} item{items.length === 1 ? "" : "s"} saved on this device.
              </p>
            </div>
            {items.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={clear}
                className="text-red-600 border-red-200 hover:bg-red-50 gap-2"
                data-testid="button-clear-wishlist"
              >
                <Trash2 className="w-4 h-4" /> Clear All
              </Button>
            )}
          </div>

          {items.length === 0 ? (
            <div className="text-center py-20 bg-white border border-heer-sand rounded-2xl">
              <Heart className="w-12 h-12 text-heer-sand mx-auto mb-3" />
              <h2 className="font-heading text-heer-text text-xl mb-1">Your wishlist is empty</h2>
              <p className="font-body text-heer-muted text-sm mb-5">Tap the heart icon on any product to save it here.</p>
              <Button asChild variant="outline">
                <Link to="/products">Browse Products</Link>
              </Button>
            </div>
          ) : (
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="grid-wishlist">
              {items.map((it) => (
                <li
                  key={it.productId}
                  className="bg-white border border-heer-sand rounded-2xl overflow-hidden flex flex-col"
                  data-testid={`wishlist-item-${it.productId}`}
                >
                  <Link to={`/products/${it.slug}`} className="aspect-square bg-heer-stone/50 block relative overflow-hidden">
                    {it.imageUrl ? (
                      <img src={it.imageUrl} alt={it.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Package className="w-10 h-10 text-heer-sand" />
                      </div>
                    )}
                  </Link>
                  <div className="p-3 flex flex-col flex-1 gap-2">
                    {it.category && (
                      <span className="font-accent text-[10px] uppercase tracking-widest text-heer-gold">{it.category}</span>
                    )}
                    <Link to={`/products/${it.slug}`}>
                      <h3 className="font-heading text-sm text-heer-text font-medium leading-snug line-clamp-2 hover:text-heer-terra">
                        {it.name}
                      </h3>
                    </Link>
                    {it.sellingPrice != null && it.sellingPrice > 0 && (
                      <p className="font-heading text-heer-terra text-base font-semibold">
                        ₹{it.sellingPrice.toLocaleString("en-IN")}
                      </p>
                    )}
                    <div className="mt-auto pt-2 grid grid-cols-2 gap-1.5">
                      {isShoppingMode && it.sellingPrice != null && it.sellingPrice > 0 ? (
                        <button
                          onClick={() => {
                            addItem({
                              kind: "product",
                              id: it.productId,
                              name: it.name,
                              imageUrl: it.imageUrl,
                              unit: null,
                              unitPrice: it.sellingPrice!,
                              slug: it.slug,
                            });
                            openCart();
                          }}
                          className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-heer-terra text-white font-accent text-[11px] font-medium hover:bg-heer-terra-dark"
                          data-testid={`button-wishlist-add-cart-${it.productId}`}
                        >
                          <ShoppingCart className="w-3 h-3" /> Add
                        </button>
                      ) : (
                        <Link
                          to={`/products/${it.slug}`}
                          className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-heer-terra/10 text-heer-terra font-accent text-[11px] font-medium hover:bg-heer-terra/15"
                        >
                          View
                        </Link>
                      )}
                      <button
                        onClick={() => remove(it.productId)}
                        className="flex items-center justify-center gap-1 py-1.5 rounded-lg border border-heer-sand text-heer-muted font-accent text-[11px] font-medium hover:bg-red-50 hover:text-red-600 hover:border-red-200"
                        data-testid={`button-wishlist-remove-${it.productId}`}
                      >
                        <Trash2 className="w-3 h-3" /> Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Layout>
  );
}
