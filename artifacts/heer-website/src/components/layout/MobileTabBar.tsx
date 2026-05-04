import { Link, useLocation } from "react-router-dom";
import { Home, Search, ShoppingCart, User, Heart } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { useShoppingMode } from "@/context/ShoppingModeContext";
import { useWishlist } from "@/context/WishlistContext";
import { cn } from "@/lib/utils";

export function MobileTabBar() {
  const location = useLocation();
  const { itemCount, openCart } = useCart();
  const { user } = useAuth();
  const { isShoppingMode } = useShoppingMode();
  const { count: wishlistCount } = useWishlist();

  const path = location.pathname;
  const isHome = path === "/";
  const isShop = path.startsWith("/products") || path.startsWith("/bundles");
  const isWishlist = path === "/wishlist";
  const isAccount = path.startsWith("/account") || path.startsWith("/login");

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/97 backdrop-blur-md border-t border-heer-sand shadow-[0_-4px_16px_rgba(0,0,0,0.06)] pb-[env(safe-area-inset-bottom)]"
      aria-label="Primary"
      data-testid="nav-mobile-tab-bar"
    >
      <div className="grid grid-cols-5 h-14">
        <TabLink to="/" active={isHome} label="Home" testid="tab-home">
          <Home className="w-[18px] h-[18px]" />
        </TabLink>
        <TabLink to="/products" active={isShop} label="Shop" testid="tab-shop">
          <Search className="w-[18px] h-[18px]" />
        </TabLink>
        {isShoppingMode ? (
          <button
            type="button"
            onClick={openCart}
            className={cn(
              "relative flex flex-col items-center justify-center gap-0.5 transition-colors",
              "text-heer-text/70 hover:text-heer-terra",
            )}
            aria-label="Open cart"
            data-testid="tab-cart"
          >
            <span className="relative">
              <ShoppingCart className="w-[18px] h-[18px]" />
              {itemCount > 0 && (
                <span
                  className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 bg-heer-terra text-white text-[9px] font-accent font-semibold rounded-full flex items-center justify-center shadow"
                  data-testid="badge-tab-cart-count"
                >
                  {itemCount > 99 ? "99+" : itemCount}
                </span>
              )}
            </span>
            <span className="font-accent text-[10px] tracking-wide">Cart</span>
          </button>
        ) : (
          <TabLink to="/contact" active={path === "/contact"} label="Inquire" testid="tab-inquire">
            <ShoppingCart className="w-[18px] h-[18px]" />
          </TabLink>
        )}
        <TabLink
          to="/wishlist"
          active={isWishlist}
          label="Wishlist"
          testid="tab-wishlist"
          badge={wishlistCount > 0 ? (wishlistCount > 99 ? "99+" : String(wishlistCount)) : null}
        >
          <Heart className="w-[18px] h-[18px]" />
        </TabLink>
        <TabLink
          to={user ? "/account" : "/login"}
          active={isAccount}
          label={user ? "Account" : "Login"}
          testid="tab-account"
        >
          <User className="w-[18px] h-[18px]" />
        </TabLink>
      </div>
    </nav>
  );
}

interface TabLinkProps {
  to: string;
  active: boolean;
  label: string;
  testid: string;
  badge?: string | null;
  children: React.ReactNode;
}

function TabLink({ to, active, label, testid, badge, children }: TabLinkProps) {
  return (
    <Link
      to={to}
      className={cn(
        "relative flex flex-col items-center justify-center gap-0.5 transition-colors",
        active ? "text-heer-terra" : "text-heer-text/70 hover:text-heer-terra",
      )}
      data-testid={testid}
      aria-current={active ? "page" : undefined}
    >
      <span className="relative">
        {children}
        {badge && (
          <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 bg-heer-terra text-white text-[9px] font-accent font-semibold rounded-full flex items-center justify-center shadow">
            {badge}
          </span>
        )}
      </span>
      <span className="font-accent text-[10px] tracking-wide">{label}</span>
    </Link>
  );
}
