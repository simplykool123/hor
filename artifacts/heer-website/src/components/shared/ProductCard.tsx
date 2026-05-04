import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MessageCircle, ShoppingCart, ArrowRight, Package, MapPin, Heart, Plus, Check } from "lucide-react";
import { useShoppingMode } from "@/context/ShoppingModeContext";
import { useAuth } from "@/context/AuthContext";
import { useWishlist } from "@/context/WishlistContext";
import { useCart } from "@/context/CartContext";
import { InquiryModal } from "./InquiryModal";
import { cn } from "@/lib/utils";

interface ProductCardProps {
  id: string;
  name: string;
  slug: string;
  tagline?: string | null;
  imageUrl?: string | null;
  category?: string | null;
  subCategory?: string | null;
  sellingPrice?: number | null;
  vastuDirection?: string[] | null;
  b2bRate?: number | null;
  stockQuantity?: number | null;
  // When the product has size/option variants, the listing passes the
  // minimum in-stock variant price so the card can show "From ₹X" instead
  // of "Price on Request" (parent products typically have selling_price=0).
  priceFrom?: number | null;
  hasVariants?: boolean;
  className?: string;
}

export function ProductCard({
  id,
  name,
  slug,
  tagline,
  imageUrl,
  category,
  subCategory,
  sellingPrice,
  vastuDirection,
  b2bRate,
  stockQuantity,
  priceFrom,
  hasVariants,
  className,
}: ProductCardProps) {
  const { isShoppingMode } = useShoppingMode();
  const { profile } = useAuth();
  const { has: inWishlist, toggle: toggleWishlist } = useWishlist();
  const { addItem, openCart } = useCart();
  const [inquiryOpen, setInquiryOpen] = useState(false);
  // Brief "Added ✓" confirmation state on the quick-add tile so the
  // customer gets visible feedback without yanking the cart drawer open
  // every time. Resets after 1.4s.
  const [justAdded, setJustAdded] = useState(false);
  useEffect(() => {
    if (!justAdded) return;
    const t = window.setTimeout(() => setJustAdded(false), 1400);
    return () => window.clearTimeout(t);
  }, [justAdded]);

  const isB2B = profile?.category === "B2B";
  const showB2BDiscount =
    isB2B &&
    b2bRate != null && b2bRate > 0 &&
    sellingPrice != null && sellingPrice > 0 &&
    b2bRate < sellingPrice;
  const price = isB2B && b2bRate != null && b2bRate > 0 ? b2bRate : sellingPrice;
  const hasPrice = price != null && price > 0;
  // Show "From ₹X" only when the parent has no own price but variants do.
  const showFromPrice = !hasPrice && !!hasVariants && priceFrom != null && priceFrom > 0;
  // Only treat as out-of-stock when the ERP has explicitly set the count to
  // zero. Null/undefined means "not tracked", which we don't want to label.
  const outOfStock = typeof stockQuantity === "number" && stockQuantity <= 0;
  // "Low stock" urgency badge — only when ERP tracks stock and 1–5 left.
  const lowStock =
    !outOfStock && typeof stockQuantity === "number" && stockQuantity > 0 && stockQuantity <= 5;
  const wished = inWishlist(id);

  // Quick-add eligibility: only when we can confidently price the line
  // without opening the product page. Variants need size/option choice;
  // out-of-stock and price-on-request need the PDP. Inquiry-only mode
  // (isShoppingMode=false) hides the cart entirely.
  const canQuickAdd = isShoppingMode && hasPrice && !outOfStock && !hasVariants;

  function handleQuickAdd(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!canQuickAdd) return;
    addItem({
      kind: "product",
      id,
      name,
      slug,
      imageUrl: imageUrl ?? null,
      unit: null,
      unitPrice: price!,
    });
    setJustAdded(true);
  }

  return (
    <>
      <div
        className={cn(
          "group bg-white rounded-xl border border-heer-sand/80 overflow-hidden hover:border-heer-terra/30 hover:shadow-[0_6px_28px_rgba(192,92,50,0.11)] transition-all duration-300 flex flex-col relative",
          className
        )}
        data-testid={`card-product-${id}`}
      >
        {/* Wishlist heart — top-right, always visible */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleWishlist({ productId: id, name, slug, imageUrl: imageUrl ?? null, category: category ?? null, sellingPrice: sellingPrice ?? null });
          }}
          className={cn(
            "absolute top-2 right-2 z-10 w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-sm shadow-sm transition-colors",
            wished
              ? "bg-heer-terra text-white"
              : "bg-white/85 text-heer-muted hover:text-heer-terra hover:bg-white",
          )}
          aria-label={wished ? "Remove from wishlist" : "Add to wishlist"}
          data-testid={`button-wishlist-${id}`}
        >
          <Heart className={cn("w-3.5 h-3.5", wished && "fill-white")} />
        </button>

        {/* Image — compact square */}
        <Link to={`/products/${slug}`} className="block relative overflow-hidden bg-heer-stone/50" style={{ aspectRatio: "1 / 1" }}>
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={name}
              className={cn(
                "w-full h-full object-cover group-hover:scale-104 transition-transform duration-500",
                outOfStock && "grayscale opacity-70",
              )}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-1.5">
              <Package className="w-8 h-8 text-heer-sand" />
              <span className="font-accent text-[9px] text-heer-muted/60 uppercase tracking-widest">No Image</span>
            </div>
          )}

          {/* Category pill — top left (sub-category preferred when present) */}
          {(subCategory || category) && (
            <div className="absolute top-2 left-2 max-w-[70%]">
              <span className="inline-block bg-black/40 backdrop-blur-sm text-white font-accent text-[9px] uppercase tracking-widest px-2 py-0.5 rounded-full truncate max-w-full">
                {subCategory ?? category}
              </span>
            </div>
          )}

          {/* Stock-out overlay */}
          {outOfStock && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span
                className="bg-red-600 text-white font-accent text-[10px] font-semibold uppercase tracking-widest px-3 py-1.5 rounded-full shadow-md"
                data-testid={`badge-out-of-stock-${id}`}
              >
                Out of Stock
              </span>
            </div>
          )}

          {/* Low-stock urgency badge — bottom-left, never overlaps category pill */}
          {lowStock && (
            <div className="absolute bottom-2 left-2 pointer-events-none">
              <span
                className="inline-flex items-center gap-1 bg-amber-500 text-white font-accent text-[9px] font-semibold uppercase tracking-widest px-2 py-0.5 rounded-full shadow-sm"
                data-testid={`badge-low-stock-${id}`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                Only {stockQuantity} left
              </span>
            </div>
          )}

          {/* Quick inquire overlay on hover */}
          {!outOfStock && (
            <div className="absolute inset-0 bg-heer-terra/0 group-hover:bg-heer-terra/5 transition-colors duration-300 flex items-end justify-end p-2 opacity-0 group-hover:opacity-100">
              <button
                onClick={(e) => { e.preventDefault(); setInquiryOpen(true); }}
                className="bg-white rounded-lg px-2.5 py-1 font-accent text-[11px] text-heer-terra font-medium shadow-sm border border-heer-terra/15 hover:bg-heer-stone transition-colors"
                data-testid={`button-quick-inquire-${id}`}
              >
                Quick Inquire
              </button>
            </div>
          )}
        </Link>

        {/* Info — compact */}
        <div className="p-3 flex flex-col flex-1 gap-1.5">
          {/* Vastu direction */}
          {vastuDirection && vastuDirection.length > 0 && (
            <div className="flex items-center gap-1">
              <MapPin className="w-2.5 h-2.5 text-heer-gold shrink-0" />
              <span className="font-accent text-[10px] text-heer-gold tracking-wide truncate">
                {vastuDirection.slice(0, 2).join(" · ")}
              </span>
            </div>
          )}

          <Link to={`/products/${slug}`}>
            <h3
              className="font-heading text-heer-text font-medium text-sm leading-snug line-clamp-2 group-hover:text-heer-terra transition-colors"
              data-testid={`text-product-name-${id}`}
            >
              {name}
            </h3>
          </Link>

          {tagline && tagline.trim().length > 0 && (
            <p
              className="font-body text-[11px] text-heer-muted leading-snug line-clamp-1 italic"
              data-testid={`text-product-tagline-${id}`}
            >
              {tagline}
            </p>
          )}

          {/* Price */}
          {isShoppingMode && hasPrice && (
            <div className="flex items-baseline gap-1.5 flex-wrap" data-testid={`text-price-${id}`}>
              <p className="font-heading text-heer-terra text-base font-semibold">
                ₹{price!.toLocaleString("en-IN")}
              </p>
              {showB2BDiscount && (
                <>
                  <span
                    className="font-body text-[11px] text-heer-muted line-through"
                    data-testid={`text-mrp-${id}`}
                  >
                    ₹{sellingPrice!.toLocaleString("en-IN")}
                  </span>
                  <span className="text-[9px] font-accent uppercase tracking-wider text-heer-gold font-semibold">B2B</span>
                </>
              )}
            </div>
          )}
          {isShoppingMode && !hasPrice && showFromPrice && (
            <div className="flex items-baseline gap-1 flex-wrap" data-testid={`text-price-from-${id}`}>
              <span className="font-accent text-[10px] uppercase tracking-wider text-heer-muted">From</span>
              <p className="font-heading text-heer-terra text-base font-semibold">
                ₹{priceFrom!.toLocaleString("en-IN")}
              </p>
              <span className="font-accent text-[10px] uppercase tracking-wider text-heer-muted">· multiple sizes</span>
            </div>
          )}
          {isShoppingMode && !hasPrice && !showFromPrice && (
            <p className="font-body text-[11px] text-heer-muted" data-testid={`text-price-on-request-${id}`}>
              Price on Request
            </p>
          )}
          {!isShoppingMode && (
            <p className="font-body text-[11px] text-heer-muted" data-testid={`text-price-on-request-${id}`}>
              Price on Request
            </p>
          )}

          {/* CTA row.
              • Quick-add eligible → big "Add" button (primary on mobile, the
                fastest path to a full cart) + small "View" tile.
              • Variants / out-of-stock / inquiry-mode → keep the original
                Inquire + View pair.
              The Add button has its own pressed-state ("Added ✓") and a
              "Cart" link that opens the drawer when tapped on the tick,
              so a hesitant customer can confirm without leaving the grid. */}
          <div className="mt-auto pt-2 flex gap-1.5">
            {canQuickAdd ? (
              <>
                <button
                  type="button"
                  onClick={justAdded ? () => openCart() : handleQuickAdd}
                  className={cn(
                    "flex-[2] flex items-center justify-center gap-1 px-2 rounded-lg font-accent text-[12px] font-semibold transition-colors min-h-[44px]",
                    justAdded
                      ? "bg-emerald-600 text-white hover:bg-emerald-700"
                      : "bg-heer-terra text-white hover:bg-heer-terra-dark active:scale-[0.98]",
                  )}
                  data-testid={`button-quick-add-${id}`}
                  aria-label={justAdded ? "Open cart" : `Add ${name} to cart`}
                >
                  {justAdded ? (
                    <><Check className="w-3.5 h-3.5" /> View Cart</>
                  ) : (
                    <><Plus className="w-3.5 h-3.5" /> Add</>
                  )}
                </button>
                <Link
                  to={`/products/${slug}`}
                  className="flex-1 flex items-center justify-center gap-1 px-2 rounded-lg border border-heer-terra/25 text-heer-terra font-accent text-[11px] font-medium hover:bg-heer-terra/5 transition-colors min-h-[44px]"
                  data-testid={`button-view-${id}`}
                  aria-label={`View ${name} details`}
                >
                  View
                </Link>
              </>
            ) : (
              <>
                <button
                  onClick={() => setInquiryOpen(true)}
                  className="flex-1 flex items-center justify-center gap-1 px-2 rounded-lg border border-heer-terra/25 text-heer-terra font-accent text-[11px] font-medium hover:bg-heer-terra/5 transition-colors min-h-[44px]"
                  data-testid={`button-inquiry-${id}`}
                >
                  <MessageCircle className="w-3 h-3" /> Inquire
                </button>
                <Link
                  to={`/products/${slug}`}
                  className="flex-1 flex items-center justify-center gap-1 px-2 rounded-lg bg-heer-terra/8 text-heer-terra font-accent text-[11px] font-medium hover:bg-heer-terra/15 transition-colors min-h-[44px]"
                  data-testid={`button-view-${id}`}
                >
                  {isShoppingMode ? <><ShoppingCart className="w-3 h-3" /> View</> : <>View <ArrowRight className="w-3 h-3" /></>}
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      <InquiryModal
        open={inquiryOpen}
        onOpenChange={setInquiryOpen}
        productId={id}
        productName={name}
      />
    </>
  );
}
