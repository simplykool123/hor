import { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X, User, ShoppingBag, ChevronDown, ShoppingCart, Heart } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useShoppingMode } from "@/context/ShoppingModeContext";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { useTaxonomy } from "@/lib/use-taxonomy";
import { cn } from "@/lib/utils";

/**
 * Mega-menu Products dropdown — mirrors plusvalueindia.com structure.
 * Two-pane layout on desktop: left column lists the main categories,
 * right pane shows the sub-categories of whichever main is hovered/active.
 *
 * Categories are read LIVE from the products table via useTaxonomy(), so
 * any add/rename/delete in the ERP automatically updates the menu — no
 * code changes required.
 */
function ProductsMegaMenu() {
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const isActive = location.pathname.startsWith("/products");
  const { taxonomy, loading } = useTaxonomy();

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  // Clamp activeIdx in case the taxonomy shrinks while the menu is open.
  const safeIdx = Math.min(activeIdx, Math.max(0, taxonomy.length - 1));
  const active = taxonomy[safeIdx];

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className={cn(
          "flex items-center gap-1 px-4 py-2 rounded-lg font-accent text-sm tracking-wide transition-colors",
          isActive
            ? "text-heer-terra bg-heer-terra/8 font-semibold"
            : "text-heer-text/80 hover:text-heer-terra hover:bg-heer-terra/5 font-medium"
        )}
        data-testid="button-products-dropdown"
        aria-haspopup="true"
        aria-expanded={open}
      >
        Products <ChevronDown className={cn("w-3.5 h-3.5 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div
          className="absolute left-0 top-full mt-1.5 w-[640px] bg-white border border-heer-sand rounded-xl shadow-xl shadow-black/10 z-50 overflow-hidden grid grid-cols-[200px_1fr]"
          data-testid="menu-products-mega"
        >
          {/* Mains column */}
          <div className="bg-heer-stone/40 border-r border-heer-sand py-2">
            <Link
              to="/products"
              onClick={() => setOpen(false)}
              className="block px-4 py-2 font-accent text-[11px] uppercase tracking-widest text-heer-terra font-semibold hover:bg-white/70 transition-colors"
              data-testid="link-cat-all"
            >
              All Products →
            </Link>
            <div className="h-px bg-heer-sand/70 mx-3 my-1" />
            {loading ? (
              <div className="px-4 py-2 font-body text-xs text-heer-muted">Loading…</div>
            ) : taxonomy.length === 0 ? (
              <div className="px-4 py-2 font-body text-xs text-heer-muted">No categories yet</div>
            ) : (
              taxonomy.map((cat, i) => (
                <Link
                  key={`${cat.slug}-${i}`}
                  to={`/products?category=${encodeURIComponent(cat.label)}`}
                  onMouseEnter={() => setActiveIdx(i)}
                  onFocus={() => setActiveIdx(i)}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "block px-4 py-2.5 font-body text-sm transition-colors",
                    i === safeIdx
                      ? "bg-white text-heer-terra font-semibold"
                      : "text-heer-text hover:bg-white/70 hover:text-heer-terra"
                  )}
                  data-testid={`link-main-${cat.slug}`}
                >
                  {cat.label}
                </Link>
              ))
            )}
          </div>
          {/* Subs panel */}
          <div className="p-4">
            {active ? (
              <>
                <Link
                  to={`/products?category=${encodeURIComponent(active.label)}`}
                  onClick={() => setOpen(false)}
                  className="block font-heading text-base text-heer-text font-semibold mb-3 hover:text-heer-terra transition-colors"
                >
                  {active.label} <span className="font-accent text-[11px] text-heer-muted ml-1">View all →</span>
                </Link>
                {active.subs.length > 0 ? (
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                    {active.subs.map((sub, si) => (
                      <Link
                        key={`${active.slug}-${sub.slug}-${si}`}
                        to={`/products?category=${encodeURIComponent(active.label)}&sub_category=${encodeURIComponent(sub.label)}`}
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1.5 font-body text-[13px] text-heer-text/85 rounded hover:text-heer-terra hover:bg-heer-stone/50 transition-colors truncate"
                        data-testid={`link-sub-${sub.slug}`}
                      >
                        {sub.label}
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="font-body text-xs text-heer-muted">
                    No sub-categories yet — browse all {active.label}.
                  </p>
                )}
              </>
            ) : (
              <p className="font-body text-sm text-heer-muted">Browse our full catalogue.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileExpandedCat, setMobileExpandedCat] = useState<string | null>(null);
  const { user, profile, signOut } = useAuth();
  const { isShoppingMode } = useShoppingMode();
  const { itemCount, openCart } = useCart();
  const { count: wishlistCount } = useWishlist();
  const location = useLocation();
  const { taxonomy, loading: taxonomyLoading } = useTaxonomy();

  const isActive = (path: string) => location.pathname === path;

  return (
    <>
      {/* ── Announcement bar ───────────────────────────────────────────────
          Single line, Poppins (font-accent), ALL CAPS, tight letter-spacing.
          Uses interpunct separators with a soft gold dividing dot for a
          neat editorial feel. */}
      <div className="bg-heer-terra text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex items-center justify-center gap-3 font-accent text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.18em]">
          <span>Authentic Vastu Remedies</span>
          <span className="text-heer-gold/90 select-none" aria-hidden="true">•</span>
          <span className="hidden sm:inline">Pan-India Shipping</span>
          <span className="hidden sm:inline text-heer-gold/90 select-none" aria-hidden="true">•</span>
          <span>Curated by Prachi</span>
        </div>
      </div>

      <header className="sticky top-0 z-40 bg-heer-cream/97 backdrop-blur-md border-b border-heer-sand">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-[60px]">

            {/* Logo */}
            <Link to="/" className="flex items-center gap-2.5 shrink-0" data-testid="link-logo">
              <div className="w-8 h-8 bg-heer-terra rounded-full flex items-center justify-center shadow-sm">
                <span className="text-white font-heading font-semibold text-sm">H</span>
              </div>
              <div className="hidden sm:block">
                <p className="font-heading font-semibold text-heer-text text-[14px] leading-tight tracking-tight">House of Remedies</p>
                <p className="font-accent text-heer-gold text-[9px] uppercase tracking-[0.2em] leading-tight">by HEER</p>
              </div>
            </Link>

            {/* Desktop nav — Combos removed (now surfaced on each PDP that has them). */}
            <nav className="hidden md:flex items-center gap-0.5">
              <Link
                to="/"
                className={cn(
                  "px-4 py-2 rounded-lg font-accent text-sm tracking-wide transition-colors",
                  isActive("/") ? "text-heer-terra bg-heer-terra/8 font-semibold" : "text-heer-text/80 hover:text-heer-terra hover:bg-heer-terra/5 font-medium"
                )}
                data-testid="link-nav-home"
              >
                Home
              </Link>
              <ProductsMegaMenu />
              <Link
                to="/vastu-guide"
                className={cn(
                  "px-4 py-2 rounded-lg font-accent text-sm tracking-wide transition-colors",
                  isActive("/vastu-guide") ? "text-heer-terra bg-heer-terra/8 font-semibold" : "text-heer-text/80 hover:text-heer-terra hover:bg-heer-terra/5 font-medium"
                )}
                data-testid="link-nav-vastu-guide"
              >
                Vastu Guide
              </Link>
              <Link
                to="/contact"
                className={cn(
                  "px-4 py-2 rounded-lg font-accent text-sm tracking-wide transition-colors",
                  isActive("/contact") ? "text-heer-terra bg-heer-terra/8 font-semibold" : "text-heer-text/80 hover:text-heer-terra hover:bg-heer-terra/5 font-medium"
                )}
                data-testid="link-nav-contact"
              >
                Contact
              </Link>
            </nav>

            {/* Right */}
            <div className="flex items-center gap-1.5">
              {isShoppingMode && (
                <span className="hidden lg:inline-flex items-center gap-1 bg-heer-gold/12 text-heer-gold border border-heer-gold/25 rounded-full px-2.5 py-1 text-[10px] font-accent font-medium tracking-wide">
                  <ShoppingBag className="w-3 h-3" /> Shop
                </span>
              )}

              <Link
                to="/wishlist"
                className="relative flex items-center justify-center w-9 h-9 rounded-lg text-heer-text/80 hover:text-heer-terra hover:bg-heer-terra/5 transition-colors"
                aria-label="Wishlist"
                data-testid="link-wishlist"
              >
                <Heart className="w-4 h-4" />
                {wishlistCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-heer-terra text-white text-[10px] font-accent font-semibold rounded-full flex items-center justify-center shadow" data-testid="badge-wishlist-count">
                    {wishlistCount}
                  </span>
                )}
              </Link>

              {isShoppingMode && (
                <button
                  onClick={openCart}
                  className="relative flex items-center justify-center w-9 h-9 rounded-lg text-heer-text/80 hover:text-heer-terra hover:bg-heer-terra/5 transition-colors"
                  aria-label="Open cart"
                  data-testid="button-open-cart"
                >
                  <ShoppingCart className="w-4 h-4" />
                  {itemCount > 0 && (
                    <span
                      className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-heer-terra text-white text-[10px] font-accent font-semibold rounded-full flex items-center justify-center shadow"
                      data-testid="badge-cart-count"
                    >
                      {itemCount}
                    </span>
                  )}
                </button>
              )}

              {user ? (
                <div className="relative group">
                  <button className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-accent text-sm font-medium text-heer-text hover:bg-heer-terra/5 transition-colors" data-testid="button-account-menu">
                    <div className="w-6 h-6 bg-heer-terra/15 rounded-full flex items-center justify-center">
                      <User className="w-3 h-3 text-heer-terra" />
                    </div>
                    <span className="hidden sm:block text-xs">{profile?.name?.split(" ")[0] ?? "Account"}</span>
                    <ChevronDown className="w-3 h-3 text-heer-muted hidden sm:block" />
                  </button>
                  <div className="absolute right-0 mt-1 w-40 bg-white border border-heer-sand rounded-xl shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 z-50">
                    <Link to="/account" className="block px-4 py-2.5 text-sm font-body text-heer-text hover:bg-heer-stone/60 rounded-t-xl transition-colors" data-testid="link-my-account">My Account</Link>
                    <button onClick={() => signOut()} className="block w-full text-left px-4 py-2.5 text-sm font-body text-red-500 hover:bg-red-50 rounded-b-xl transition-colors" data-testid="button-sign-out">Sign Out</button>
                  </div>
                </div>
              ) : (
                <Link
                  to="/login"
                  className="flex items-center gap-1.5 bg-heer-terra text-white px-3.5 py-1.5 rounded-lg font-accent text-xs font-medium hover:bg-heer-terra-dark transition-colors shadow-sm"
                  data-testid="link-login"
                >
                  <User className="w-3 h-3" /> Login
                </Link>
              )}

              <button
                onClick={() => setMobileOpen(!mobileOpen)}
                className="md:hidden p-1.5 rounded-lg hover:bg-heer-terra/5 transition-colors text-heer-text"
                data-testid="button-mobile-menu"
                aria-label="Toggle menu"
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile nav — collapsible category sections, also driven live from DB. */}
        {mobileOpen && (
          <div className="md:hidden border-t border-heer-sand/70 bg-heer-cream py-2 px-4 max-h-[calc(100vh-100px)] overflow-y-auto">
            <Link to="/" onClick={() => setMobileOpen(false)} className="block px-3 py-2.5 font-accent text-sm font-medium text-heer-text/80 hover:text-heer-terra rounded-lg hover:bg-heer-terra/5 transition-colors">Home</Link>
            <Link to="/products" onClick={() => setMobileOpen(false)} className="block px-3 py-2.5 font-accent text-sm font-medium text-heer-text/80 hover:text-heer-terra rounded-lg hover:bg-heer-terra/5 transition-colors">All Products</Link>

            <div className="my-1 border-t border-heer-sand/70" />
            <p className="px-3 pt-2 pb-1 font-accent text-[10px] uppercase tracking-widest text-heer-muted">Shop by Category</p>
            {taxonomyLoading ? (
              <p className="px-3 py-2 font-body text-xs text-heer-muted">Loading categories…</p>
            ) : taxonomy.length === 0 ? (
              <p className="px-3 py-2 font-body text-xs text-heer-muted">No categories available.</p>
            ) : (
              taxonomy.map((cat, i) => {
                // Composite key prevents collisions when two distinct labels
                // happen to normalize to the same slug.
                const rowKey = `${cat.slug}-${i}`;
                const expanded = mobileExpandedCat === rowKey;
                return (
                  <div key={rowKey}>
                    <button
                      onClick={() => setMobileExpandedCat(expanded ? null : rowKey)}
                      className="w-full flex items-center justify-between px-3 py-2.5 font-accent text-sm font-medium text-heer-text/80 hover:text-heer-terra rounded-lg hover:bg-heer-terra/5 transition-colors"
                      aria-expanded={expanded}
                      data-testid={`mobile-cat-toggle-${cat.slug}`}
                    >
                      <span>{cat.label}</span>
                      {cat.subs.length > 0 && (
                        <ChevronDown className={cn("w-3.5 h-3.5 transition-transform", expanded && "rotate-180")} />
                      )}
                    </button>
                    {expanded && (
                      <div className="pl-5 pb-1">
                        <Link
                          to={`/products?category=${encodeURIComponent(cat.label)}`}
                          onClick={() => setMobileOpen(false)}
                          className="block px-3 py-1.5 font-accent text-xs uppercase tracking-wider text-heer-terra hover:bg-heer-terra/5 rounded transition-colors"
                        >
                          All {cat.label}
                        </Link>
                        {cat.subs.map((sub, si) => (
                          <Link
                            key={`${rowKey}-${sub.slug}-${si}`}
                            to={`/products?category=${encodeURIComponent(cat.label)}&sub_category=${encodeURIComponent(sub.label)}`}
                            onClick={() => setMobileOpen(false)}
                            className="block px-3 py-1.5 font-body text-[13px] text-heer-text/75 hover:text-heer-terra hover:bg-heer-stone/50 rounded transition-colors"
                          >
                            {sub.label}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            <div className="my-1 border-t border-heer-sand/70" />
            <Link to="/wishlist" onClick={() => setMobileOpen(false)} className="block px-3 py-2.5 font-accent text-sm font-medium text-heer-text/80 hover:text-heer-terra rounded-lg hover:bg-heer-terra/5 transition-colors">My Wishlist</Link>
            <Link to="/vastu-guide" onClick={() => setMobileOpen(false)} className="block px-3 py-2.5 font-accent text-sm font-medium text-heer-text/80 hover:text-heer-terra rounded-lg hover:bg-heer-terra/5 transition-colors">Vastu Guide</Link>
            <Link to="/contact" onClick={() => setMobileOpen(false)} className="block px-3 py-2.5 font-accent text-sm font-medium text-heer-text/80 hover:text-heer-terra rounded-lg hover:bg-heer-terra/5 transition-colors">Contact</Link>
          </div>
        )}
      </header>
    </>
  );
}
