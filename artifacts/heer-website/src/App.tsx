import { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HelmetProvider } from "react-helmet-async";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ShoppingModeProvider, useSiteStatus } from "@/context/ShoppingModeContext";
import { AuthProvider } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import { WishlistProvider } from "@/context/WishlistContext";
import { CartDrawer } from "@/components/shared/CartDrawer";

const queryClient = new QueryClient();

const MaintenancePage = lazy(() => import("@/pages/maintenance"));

const HomePage = lazy(() => import("@/pages/home"));
const ProductsPage = lazy(() => import("@/pages/products"));
const ProductDetailPage = lazy(() => import("@/pages/product-detail"));
const BundlesPage = lazy(() => import("@/pages/bundles"));
const BundleDetailPage = lazy(() => import("@/pages/bundle-detail"));
const WishlistPage = lazy(() => import("@/pages/wishlist"));
const VastuGuidePage = lazy(() => import("@/pages/vastu-guide"));
const LoginPage = lazy(() => import("@/pages/login"));
const ResetPasswordPage = lazy(() => import("@/pages/reset-password"));
const AccountPage = lazy(() => import("@/pages/account"));
const OrderDetailPage = lazy(() => import("@/pages/order-detail"));
const InvoiceViewPage = lazy(() => import("@/pages/invoice-view"));
const AdminSettingsPage = lazy(() => import("@/pages/admin-settings"));
const ContactPage = lazy(() => import("@/pages/contact"));
const PrivacyPolicyPage = lazy(() => import("@/pages/privacy-policy"));
const TermsPage = lazy(() => import("@/pages/terms"));
const RefundPolicyPage = lazy(() => import("@/pages/refund-policy"));
const ShippingPolicyPage = lazy(() => import("@/pages/shipping-policy"));
const NotFoundPage = lazy(() => import("@/pages/not-found"));

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-heer-cream">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-2 border-heer-violet border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-heer-muted font-body">Loading...</p>
      </div>
    </div>
  );
}

function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/products" element={<ProductsPage />} />
        <Route path="/products/:slug" element={<ProductDetailPage />} />
        <Route path="/bundles" element={<BundlesPage />} />
        <Route path="/bundles/:slug" element={<BundleDetailPage />} />
        <Route path="/wishlist" element={<WishlistPage />} />
        <Route path="/vastu-guide" element={<VastuGuidePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/account/orders/:id" element={<OrderDetailPage />} />
        <Route path="/invoice/:id" element={<InvoiceViewPage />} />
        <Route path="/admin/settings" element={<AdminSettingsPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/refund-policy" element={<RefundPolicyPage />} />
        <Route path="/shipping-policy" element={<ShippingPolicyPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}

function SiteShell() {
  const { websiteOpen, loading } = useSiteStatus();

  if (loading) return <PageLoader />;

  if (!websiteOpen) {
    return (
      <Suspense fallback={<PageLoader />}>
        <MaintenancePage />
      </Suspense>
    );
  }

  return (
    <CartProvider>
      <WishlistProvider>
        <AppRoutes />
        <CartDrawer />
      </WishlistProvider>
    </CartProvider>
  );
}

function App() {
  return (
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <BrowserRouter basename={import.meta.env.BASE_URL}>
            <AuthProvider>
              <ShoppingModeProvider>
                <SiteShell />
                <Toaster />
              </ShoppingModeProvider>
            </AuthProvider>
          </BrowserRouter>
        </TooltipProvider>
      </QueryClientProvider>
    </HelmetProvider>
  );
}

export default App;
