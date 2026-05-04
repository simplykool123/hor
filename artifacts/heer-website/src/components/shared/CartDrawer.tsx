import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Minus, Plus, Trash2, ShoppingBag, ArrowRight, Package, ShieldCheck, Loader2, CheckCircle, AlertTriangle, Tag, ChevronDown, ChevronUp, MapPin, Truck } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { useShoppingMode } from "@/context/ShoppingModeContext";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter, SheetClose } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { openRazorpayCheckout } from "@/lib/razorpay";
import { supabase } from "@/lib/supabase";

type CheckoutStep = "cart" | "details" | "processing" | "success" | "error";

interface CheckoutResult {
  so_number: string;
  sales_order_id: string;
}

interface ShippingQuote {
  subtotal_inr: number;
  shipping_inr: number;
  total_inr: number;
  weight_grams: number;
  free_shipping_threshold_inr: number;
  qualifies_for_free_shipping: boolean;
  amount_to_free_shipping_inr: number;
  // When true, the parcel exceeds the heavy-item threshold and the
  // customer is routed through the manual quote flow instead of paying.
  requires_shipping_quote?: boolean;
  heavy_item_threshold_grams?: number | null;
}

export function CartDrawer() {
  const { items, isOpen, closeCart, setQuantity, removeItem, subtotal, clear } = useCart();
  const { user, profile } = useAuth();
  const { isShoppingMode } = useShoppingMode();
  const navigate = useNavigate();

  const [step, setStep] = useState<CheckoutStep>("cart");
  // Distinguishes a normal paid order from a heavy-item quote-pending
  // order on the success screen — the copy and follow-up are different.
  const [isQuotePending, setIsQuotePending] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pincode, setPincode] = useState("");

  // ── Ship-to-different-address (mirrors the B2B sales-order flow in
  //    the ERP, where ship_to_* fields override customer_* on delivery).
  const [shipToDifferent, setShipToDifferent] = useState(false);
  const [shipName, setShipName] = useState("");
  const [shipPhone, setShipPhone] = useState("");
  const [shipAddress, setShipAddress] = useState("");
  const [shipCity, setShipCity] = useState("");
  const [shipState, setShipState] = useState("");
  const [shipPincode, setShipPincode] = useState("");

  const [errorMessage, setErrorMessage] = useState("");
  const [result, setResult] = useState<CheckoutResult | null>(null);
  const [expandedBundles, setExpandedBundles] = useState<Record<string, boolean>>({});

  // Server-computed shipping quote. We fetch it whenever the cart contents
  // change while the drawer is open, so the customer sees an accurate
  // Subtotal / Shipping / Total breakdown before committing to pay.
  const [shipQuote, setShipQuote] = useState<ShippingQuote | null>(null);
  const [shipQuoteLoading, setShipQuoteLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || items.length === 0 || !user) {
      setShipQuote(null);
      return;
    }
    const apiItems = items.map((it) =>
      it.kind === "bundle"
        ? { bundle_id: it.id, quantity: it.quantity }
        : it.variantId
          ? { product_id: it.id, variant_id: it.variantId, quantity: it.quantity }
          : { product_id: it.id, quantity: it.quantity },
    );
    const ctrl = new AbortController();
    setShipQuoteLoading(true);
    (async () => {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;
        if (!token) return;
        const r = await fetch("/api/shipping/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ items: apiItems }),
          signal: ctrl.signal,
        });
        if (!r.ok) return;
        const data = (await r.json()) as ShippingQuote;
        setShipQuote(data);
      } catch (err) {
        if ((err as { name?: string }).name !== "AbortError") {
          // Quote failure isn't fatal — checkout still works, just with
          // shipping computed silently on the server side.
          // eslint-disable-next-line no-console
          console.warn("Shipping quote fetch failed", err);
        }
      } finally {
        setShipQuoteLoading(false);
      }
    })();
    return () => ctrl.abort();
  }, [isOpen, items, user]);

  useEffect(() => {
    if (isOpen) {
      setStep("cart");
      setIsQuotePending(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (step === "details") {
      setName((curr) => curr || profile?.name || user?.email?.split("@")[0] || "");
      setEmail((curr) => curr || user?.email || "");
      setPhone((curr) => curr || profile?.phone || "");
      setAddress((curr) => curr || profile?.address || "");
      setCity((curr) => curr || profile?.city || "");
      setState((curr) => curr || profile?.state || "");
      setPincode((curr) => curr || profile?.pincode || "");
    }
  }, [step, profile, user]);

  function handleContinueToDetails() {
    setErrorMessage("");
    if (!user) {
      closeCart();
      navigate("/login", { state: { from: "/products" } });
      return;
    }
    setStep("details");
  }

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage("");

    if (!name.trim() || !email.trim() || !phone.trim() || !address.trim() || !city.trim() || !state.trim() || !pincode.trim()) {
      setErrorMessage("Please complete all billing fields before paying.");
      return;
    }
    if (
      shipToDifferent &&
      (!shipName.trim() || !shipPhone.trim() || !shipAddress.trim() || !shipCity.trim() || !shipState.trim() || !shipPincode.trim())
    ) {
      setErrorMessage("Please complete the shipping address or untick \"Ship to a different address\".");
      return;
    }
    if (items.length === 0) {
      setErrorMessage("Your cart is empty.");
      return;
    }

    setStep("processing");

    // Server prices authoritatively. Each line is either a product or a
    // bundle reference — never both. The server expands bundles itself.
    const apiItems = items.map((it) =>
      it.kind === "bundle"
        ? { bundle_id: it.id, quantity: it.quantity }
        : it.variantId
          ? { product_id: it.id, variant_id: it.variantId, quantity: it.quantity }
          : { product_id: it.id, quantity: it.quantity },
    );

    const customerPayload = { name, phone, address, city, state, pincode };
    const shipToPayload = shipToDifferent
      ? {
          name: shipName,
          phone: shipPhone,
          address: shipAddress,
          city: shipCity,
          state: shipState,
          pincode: shipPincode,
        }
      : null;

    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) {
      setStep("error");
      setErrorMessage("Please sign in again to complete checkout.");
      return;
    }
    const authHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    };

    // ── Heavy-parcel branch ───────────────────────────────────────────
    // Skip Razorpay entirely. Persist a quote-pending order and show
    // the success screen with the "we'll contact you" copy.
    if (shipQuote?.requires_shipping_quote) {
      try {
        const quoteRes = await fetch("/api/checkout/quote-request", {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({
            items: apiItems,
            customer: customerPayload,
            ship_to: shipToPayload,
          }),
        });
        if (!quoteRes.ok) {
          const body = await quoteRes.json().catch(() => ({}));
          throw new Error(body?.message || body?.error || `HTTP ${quoteRes.status}`);
        }
        const quoteData = (await quoteRes.json()) as CheckoutResult;
        setResult(quoteData);
        setIsQuotePending(true);
        clear();
        setStep("success");
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Could not submit your shipping quote request.";
        setErrorMessage(msg);
        setStep("error");
      }
      return;
    }

    try {
      const orderRes = await fetch("/api/razorpay/order", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ items: apiItems }),
      });

      if (!orderRes.ok) {
        const body = await orderRes.json().catch(() => ({}));
        const detail = body?.message || body?.error || `HTTP ${orderRes.status}`;
        throw new Error(`Could not start payment: ${detail}`);
      }

      const orderData = (await orderRes.json()) as {
        razorpay_order_id: string;
        razorpay_key_id: string;
        amount_paise: number;
        currency: string;
      };

      await new Promise<void>((resolve, reject) => {
        let settled = false;

        openRazorpayCheckout({
          key: orderData.razorpay_key_id,
          amount: orderData.amount_paise,
          currency: orderData.currency,
          name: "House of Remedies by HEER",
          description: `${items.length} item${items.length === 1 ? "" : "s"}`,
          order_id: orderData.razorpay_order_id,
          theme: { color: "#C05C32" },
          prefill: { name, email, contact: phone },
          modal: {
            confirm_close: true,
            ondismiss: () => {
              if (settled) return;
              settled = true;
              reject(new Error("Payment was cancelled."));
            },
          },
          handler: async (resp) => {
            if (settled) return;
            settled = true;
            try {
              const verifyRes = await fetch("/api/razorpay/verify", {
                method: "POST",
                headers: authHeaders,
                body: JSON.stringify({
                  razorpay_order_id: resp.razorpay_order_id,
                  razorpay_payment_id: resp.razorpay_payment_id,
                  razorpay_signature: resp.razorpay_signature,
                  items: apiItems,
                  customer: customerPayload,
                  ship_to: shipToPayload,
                }),
              });

              if (!verifyRes.ok) {
                const body = await verifyRes.json().catch(() => ({}));
                throw new Error(body?.message || body?.error || `HTTP ${verifyRes.status}`);
              }

              const verifyData = (await verifyRes.json()) as CheckoutResult;
              setResult(verifyData);
              clear();
              setStep("success");
              resolve();
            } catch (err) {
              reject(err);
            }
          },
        }).catch((err) => {
          if (settled) return;
          settled = true;
          reject(err);
        });
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      setErrorMessage(msg);
      setStep("error");
    }
  }

  return (
    <Sheet open={isOpen} onOpenChange={(open) => (open ? null : closeCart())}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-heer-terra" />
            {step === "success" ? "Order Confirmed" : step === "details" ? "Delivery Details" : "Your Cart"}
          </SheetTitle>
          <SheetDescription className="sr-only">
            {step === "details"
              ? "Enter your delivery details and pay securely with Razorpay."
              : step === "success"
                ? "Your order has been placed."
                : step === "error"
                  ? "There was a problem with your payment."
                  : "Review the items in your cart before checkout."}
          </SheetDescription>
        </SheetHeader>

        {step === "cart" && (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-4" data-testid="cart-items-list">
              {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center gap-3 py-12">
                  <div className="w-14 h-14 bg-heer-stone/60 rounded-full flex items-center justify-center">
                    <ShoppingBag className="w-6 h-6 text-heer-muted" />
                  </div>
                  <div>
                    <p className="font-heading text-heer-text font-semibold">Your cart is empty</p>
                    <p className="font-body text-heer-muted text-sm mt-1 max-w-xs">
                      Browse our products and add items you love to start a checkout.
                    </p>
                  </div>
                  <SheetClose asChild>
                    <Button asChild variant="outline" className="mt-2" data-testid="button-cart-browse">
                      <Link to="/products">Browse Products</Link>
                    </Button>
                  </SheetClose>
                </div>
              ) : (
                <ul className="space-y-3">
                  {items.map((it) => {
                    const isBundle = it.kind === "bundle";
                    const detailHref = isBundle ? `/bundles/${it.slug}` : `/products/${it.slug}`;
                    const expanded = !!expandedBundles[it.key];
                    return (
                      <li
                        key={it.key}
                        className="bg-white border border-heer-sand rounded-xl p-3"
                        data-testid={`cart-item-${it.id}`}
                      >
                        <div className="flex gap-3">
                          <Link
                            to={detailHref}
                            onClick={closeCart}
                            className="w-16 h-16 shrink-0 rounded-lg overflow-hidden bg-heer-stone/60 border border-heer-sand"
                          >
                            {it.imageUrl ? (
                              <img src={it.imageUrl} alt={it.name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <Package className="w-5 h-5 text-heer-sand" />
                              </div>
                            )}
                          </Link>
                          <div className="flex-1 min-w-0 flex flex-col">
                            <div className="flex items-start gap-1.5">
                              {isBundle && (
                                <span className="bg-heer-gold/15 text-heer-gold text-[9px] font-accent font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded shrink-0 mt-0.5 inline-flex items-center gap-0.5">
                                  <Tag className="w-2.5 h-2.5" /> Combo
                                </span>
                              )}
                              <Link
                                to={detailHref}
                                onClick={closeCart}
                                className="font-accent text-sm text-heer-text font-medium leading-snug line-clamp-2 hover:text-heer-terra"
                              >
                                {it.name}
                              </Link>
                            </div>
                            {it.variantName && (
                              <p className="font-body text-[11px] text-heer-muted mt-0.5" data-testid={`text-variant-${it.id}`}>
                                Size: <span className="text-heer-text font-medium">{it.variantName}</span>
                              </p>
                            )}
                            <p className="font-body text-xs text-heer-muted mt-0.5">
                              ₹{it.unitPrice.toLocaleString("en-IN")}
                              {it.unit ? ` / ${it.unit}` : ""}
                            </p>
                            <div className="flex items-center justify-between mt-2">
                              <div className="flex items-center gap-1 border border-heer-sand rounded-lg overflow-hidden">
                                <button
                                  onClick={() => setQuantity(it.key, it.quantity - 1)}
                                  className="w-7 h-7 flex items-center justify-center hover:bg-heer-stone/70 transition-colors"
                                  aria-label="Decrease quantity"
                                  data-testid={`button-qty-decrease-${it.id}`}
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span
                                  className="w-7 text-center font-accent text-sm text-heer-text"
                                  data-testid={`text-qty-${it.id}`}
                                >
                                  {it.quantity}
                                </span>
                                <button
                                  onClick={() => setQuantity(it.key, it.quantity + 1)}
                                  className="w-7 h-7 flex items-center justify-center hover:bg-heer-stone/70 transition-colors"
                                  aria-label="Increase quantity"
                                  data-testid={`button-qty-increase-${it.id}`}
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="font-heading text-sm text-heer-terra font-semibold" data-testid={`text-line-total-${it.id}`}>
                                  ₹{(it.unitPrice * it.quantity).toLocaleString("en-IN")}
                                </span>
                                <button
                                  onClick={() => removeItem(it.key)}
                                  className="text-heer-muted hover:text-red-500 p-1 rounded-md hover:bg-red-50 transition-colors"
                                  aria-label="Remove item"
                                  data-testid={`button-remove-${it.id}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                        {/* Expandable bundle contents */}
                        {isBundle && it.bundleItems && it.bundleItems.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-heer-sand/50">
                            <button
                              onClick={() => setExpandedBundles((prev) => ({ ...prev, [it.key]: !expanded }))}
                              className="flex items-center gap-1 text-[11px] font-accent text-heer-muted hover:text-heer-terra"
                              data-testid={`button-bundle-toggle-${it.id}`}
                            >
                              {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                              {expanded ? "Hide" : "View"} {it.bundleItems.length} item{it.bundleItems.length === 1 ? "" : "s"} in this combo
                            </button>
                            {expanded && (
                              <ul className="mt-1.5 space-y-1 ml-3 border-l border-heer-sand/60 pl-2">
                                {it.bundleItems.map((bi) => (
                                  <li key={bi.product_id} className="font-body text-[11px] text-heer-text/75">
                                    × {bi.quantity} — {bi.product_name}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {items.length > 0 && (
              <SheetFooter>
                <div className="flex items-center justify-between font-accent text-sm text-heer-muted">
                  <span>Subtotal</span>
                  <span className="font-heading text-heer-text font-semibold text-base" data-testid="text-cart-subtotal">
                    ₹{subtotal.toLocaleString("en-IN")}
                  </span>
                </div>

                {/* ── Heavy-parcel notice (overrides free-shipping hint) ─── */}
                {shipQuote?.requires_shipping_quote && (
                  <div className="bg-amber-50 border border-amber-200 rounded-md px-2.5 py-2 -mt-1" data-testid="block-heavy-parcel-notice">
                    <p className="font-body text-[11px] text-amber-800 leading-snug">
                      <Package className="inline w-3 h-3 mr-1 -mt-0.5" />
                      <span className="font-semibold">Heavy parcel</span> — about{" "}
                      {(shipQuote.weight_grams / 1000).toFixed(1)} kg. Shipping cost varies by
                      destination, so we'll contact you with a courier quote before dispatch.
                    </p>
                  </div>
                )}

                {/* ── Free-shipping progress hint ───────────────────── */}
                {shipQuote && !shipQuote.requires_shipping_quote && !shipQuote.qualifies_for_free_shipping && shipQuote.amount_to_free_shipping_inr > 0 && (
                  <div className="bg-heer-cream-alt/70 border border-heer-sand rounded-md px-2.5 py-1.5 -mt-1" data-testid="block-free-shipping-progress">
                    <p className="font-body text-[11px] text-heer-text leading-snug">
                      <Truck className="inline w-3 h-3 mr-1 -mt-0.5 text-heer-terra" />
                      Add <span className="font-semibold text-heer-terra">₹{shipQuote.amount_to_free_shipping_inr.toLocaleString("en-IN")}</span> more for <span className="font-semibold">FREE shipping</span>
                    </p>
                    <div className="mt-1 h-1 bg-heer-sand rounded-full overflow-hidden">
                      <div
                        className="h-full bg-heer-terra transition-all"
                        style={{
                          width: `${Math.min(100, Math.round((shipQuote.subtotal_inr / shipQuote.free_shipping_threshold_inr) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
                {shipQuote?.qualifies_for_free_shipping && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-md px-2.5 py-1.5 -mt-1" data-testid="block-free-shipping-earned">
                    <p className="font-body text-[11px] text-emerald-700 leading-snug font-medium">
                      <CheckCircle className="inline w-3 h-3 mr-1 -mt-0.5" /> You've earned FREE shipping!
                    </p>
                  </div>
                )}
                {!shipQuote && !user && (
                  <p className="font-body text-[11px] text-heer-muted -mt-1">
                    Sign in to see shipping cost. Free shipping on orders above a threshold.
                  </p>
                )}
                <Button
                  size="lg"
                  className="w-full gap-2 bg-heer-terra hover:bg-heer-terra-dark text-white"
                  onClick={handleContinueToDetails}
                  disabled={!isShoppingMode}
                  data-testid="button-proceed-checkout"
                >
                  {isShoppingMode ? (
                    <>
                      {shipQuote?.requires_shipping_quote ? "Continue to Quote Request" : "Proceed to Checkout"}
                      <ArrowRight className="w-4 h-4" />
                    </>
                  ) : (
                    "Checkout disabled"
                  )}
                </Button>
                {!isShoppingMode && (
                  <p className="text-[11px] font-body text-heer-muted text-center -mt-1">
                    Direct checkout is currently unavailable. Please use Inquiry instead.
                  </p>
                )}
              </SheetFooter>
            )}
          </>
        )}

        {step === "details" && (
          <form onSubmit={handleCheckout} className="flex-1 flex flex-col min-h-0" data-testid="form-checkout">
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              <div className="bg-heer-cream-alt/50 border border-heer-sand rounded-lg p-3 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-heer-green mt-0.5 shrink-0" />
                <p className="font-body text-xs text-heer-muted leading-relaxed">
                  Payments are processed securely by Razorpay. We don't store your card details.
                </p>
              </div>

              {/* ── Billing address (always required) ──────────────── */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-heer-terra" />
                  <h4 className="font-accent text-[11px] uppercase tracking-widest text-heer-text font-semibold">
                    {shipToDifferent ? "Billing Address" : "Billing & Delivery Address"}
                  </h4>
                </div>
                <div className="grid grid-cols-1 gap-3">
                  <Field label="Full Name *">
                    <Input value={name} onChange={(e) => setName(e.target.value)} required data-testid="input-checkout-name" />
                  </Field>
                  <Field label="Email *">
                    <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required data-testid="input-checkout-email" />
                  </Field>
                  <Field label="Phone *">
                    <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required data-testid="input-checkout-phone" />
                  </Field>
                  <Field label="Address *">
                    <Textarea value={address} onChange={(e) => setAddress(e.target.value)} rows={2} required data-testid="input-checkout-address" />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="City *">
                      <Input value={city} onChange={(e) => setCity(e.target.value)} required data-testid="input-checkout-city" />
                    </Field>
                    <Field label="State *">
                      <Input value={state} onChange={(e) => setState(e.target.value)} required data-testid="input-checkout-state" />
                    </Field>
                  </div>
                  <Field label="Pincode *">
                    <Input value={pincode} onChange={(e) => setPincode(e.target.value)} inputMode="numeric" pattern="[0-9]{6}" required data-testid="input-checkout-pincode" />
                  </Field>
                </div>
              </div>

              {/* ── Ship-to-different toggle ──────────────────────────
                  Mirrors the ERP sales-order pattern (customer_* +
                  ship_to_*) so admin sees both addresses on the order. */}
              <label
                className="flex items-start gap-2.5 cursor-pointer select-none p-3 rounded-lg border border-heer-sand bg-white hover:border-heer-terra/40 transition-colors"
                data-testid="toggle-ship-to-different"
              >
                <input
                  type="checkbox"
                  checked={shipToDifferent}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setShipToDifferent(next);
                    // Pre-fill recipient with billing name on first open so
                    // the typical case (gift to same person) is one click.
                    if (next && !shipName.trim()) setShipName(name);
                    if (next && !shipPhone.trim()) setShipPhone(phone);
                  }}
                  className="mt-0.5 h-4 w-4 rounded border-heer-sand text-heer-terra focus:ring-heer-terra/30"
                  data-testid="checkbox-ship-to-different"
                />
                <div className="flex-1">
                  <p className="font-accent text-xs text-heer-text font-medium leading-tight">
                    Ship to a different address
                  </p>
                  <p className="font-body text-[11px] text-heer-muted mt-0.5 leading-snug">
                    Sending this order as a gift, or to a different home/office? Add a separate delivery address.
                  </p>
                </div>
              </label>

              {/* ── Shipping address (only when toggled) ──────────── */}
              {shipToDifferent && (
                <div className="space-y-3 border-l-2 border-heer-terra/30 pl-3" data-testid="block-ship-to">
                  <div className="flex items-center gap-2">
                    <Truck className="w-3.5 h-3.5 text-heer-terra" />
                    <h4 className="font-accent text-[11px] uppercase tracking-widest text-heer-text font-semibold">
                      Shipping Address
                    </h4>
                  </div>
                  <div className="grid grid-cols-1 gap-3">
                    <Field label="Recipient Name *">
                      <Input value={shipName} onChange={(e) => setShipName(e.target.value)} required data-testid="input-ship-name" />
                    </Field>
                    <Field label="Recipient Phone *">
                      <Input type="tel" value={shipPhone} onChange={(e) => setShipPhone(e.target.value)} required data-testid="input-ship-phone" />
                    </Field>
                    <Field label="Address *">
                      <Textarea value={shipAddress} onChange={(e) => setShipAddress(e.target.value)} rows={2} required data-testid="input-ship-address" />
                    </Field>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="City *">
                        <Input value={shipCity} onChange={(e) => setShipCity(e.target.value)} required data-testid="input-ship-city" />
                      </Field>
                      <Field label="State *">
                        <Input value={shipState} onChange={(e) => setShipState(e.target.value)} required data-testid="input-ship-state" />
                      </Field>
                    </div>
                    <Field label="Pincode *">
                      <Input value={shipPincode} onChange={(e) => setShipPincode(e.target.value)} inputMode="numeric" pattern="[0-9]{6}" required data-testid="input-ship-pincode" />
                    </Field>
                  </div>
                </div>
              )}

              <div className="bg-white border border-heer-sand rounded-lg p-3 space-y-1.5" data-testid="block-checkout-summary">
                <div className="flex items-center justify-between font-body text-sm">
                  <span className="text-heer-muted">Items</span>
                  <span className="text-heer-text">{items.length}</span>
                </div>
                <div className="flex items-center justify-between font-body text-sm">
                  <span className="text-heer-muted">Subtotal</span>
                  <span className="text-heer-text" data-testid="text-checkout-subtotal">
                    ₹{(shipQuote?.subtotal_inr ?? subtotal).toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="flex items-center justify-between font-body text-sm">
                  <span className="text-heer-muted inline-flex items-center gap-1">
                    <Truck className="w-3 h-3" /> Shipping
                    {shipQuote && shipQuote.weight_grams > 0 && (
                      <span className="text-[10px] text-heer-muted/70">
                        ({(shipQuote.weight_grams / 1000).toFixed(2)} kg)
                      </span>
                    )}
                  </span>
                  {shipQuoteLoading ? (
                    <Loader2 className="w-3 h-3 animate-spin text-heer-muted" />
                  ) : shipQuote?.requires_shipping_quote ? (
                    <span className="text-amber-700 font-semibold text-xs" data-testid="text-checkout-shipping">
                      Quoted separately
                    </span>
                  ) : shipQuote?.qualifies_for_free_shipping ? (
                    <span className="text-emerald-600 font-semibold" data-testid="text-checkout-shipping">FREE</span>
                  ) : shipQuote ? (
                    <span className="text-heer-text" data-testid="text-checkout-shipping">
                      ₹{shipQuote.shipping_inr.toLocaleString("en-IN")}
                    </span>
                  ) : (
                    <span className="text-heer-muted text-xs">Calculating…</span>
                  )}
                </div>
                <div className="border-t border-heer-sand pt-1.5 mt-1.5 flex items-center justify-between font-accent text-base">
                  <span className="text-heer-text font-medium">
                    {shipQuote?.requires_shipping_quote ? "Items Total" : "Total"}
                  </span>
                  <span className="font-heading text-heer-terra font-semibold" data-testid="text-checkout-total">
                    ₹{(shipQuote?.requires_shipping_quote
                      ? shipQuote.subtotal_inr
                      : (shipQuote?.total_inr ?? subtotal)
                    ).toLocaleString("en-IN")}
                  </span>
                </div>
                {shipQuote?.requires_shipping_quote && (
                  <p className="font-body text-[11px] text-amber-800 leading-snug pt-1">
                    No payment is taken now. We'll send you a final invoice including shipping once we've quoted your courier.
                  </p>
                )}
                {shipQuote && !shipQuote.requires_shipping_quote && !shipQuote.qualifies_for_free_shipping && shipQuote.amount_to_free_shipping_inr > 0 && (
                  <p className="font-body text-[11px] text-heer-muted leading-snug pt-1">
                    Add ₹{shipQuote.amount_to_free_shipping_inr.toLocaleString("en-IN")} more for free shipping.
                  </p>
                )}
              </div>

              {errorMessage && (
                <p className="text-sm text-red-600 font-body" data-testid="text-checkout-error">{errorMessage}</p>
              )}
            </div>

            <SheetFooter>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setStep("cart")} className="flex-1" data-testid="button-checkout-back">Back</Button>
                <Button
                  type="submit"
                  className="flex-1 bg-heer-terra hover:bg-heer-terra-dark text-white"
                  data-testid={shipQuote?.requires_shipping_quote ? "button-request-quote" : "button-pay-now"}
                >
                  {shipQuote?.requires_shipping_quote
                    ? "Request Shipping Quote"
                    : `Pay ₹${(shipQuote?.total_inr ?? subtotal).toLocaleString("en-IN")}`}
                </Button>
              </div>
            </SheetFooter>
          </form>
        )}

        {step === "processing" && (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <Loader2 className="w-10 h-10 text-heer-terra animate-spin" />
            <p className="font-heading text-heer-text">
              {shipQuote?.requires_shipping_quote ? "Submitting your request…" : "Opening secure payment…"}
            </p>
            <p className="font-body text-sm text-heer-muted">Don't refresh or close this window.</p>
          </div>
        )}

        {step === "success" && (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 px-6 py-12 text-center">
            <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center">
              <CheckCircle className="w-9 h-9 text-emerald-600" />
            </div>
            <div>
              <p className="font-heading text-heer-text text-lg font-semibold">
                {isQuotePending ? "Request received!" : "Thank you!"}
              </p>
              <p className="font-body text-sm text-heer-muted mt-1">
                {isQuotePending
                  ? `We've logged your request${result?.so_number ? ` (${result.so_number})` : ""}.`
                  : `Your order${result?.so_number ? ` ${result.so_number}` : ""} has been confirmed.`}
              </p>
            </div>
            <p className="font-body text-xs text-heer-muted max-w-xs">
              {isQuotePending
                ? "Because your parcel is heavy, our team will quote shipping based on your destination and contact you with a final invoice. No payment was taken now."
                : "Our team will reach out shortly with shipping details. You can also see this order under My Account."}
            </p>
            <div className="flex gap-2 w-full mt-2">
              <Button asChild variant="outline" className="flex-1" onClick={() => closeCart()} data-testid="button-success-account">
                <Link to={result?.sales_order_id ? `/account/orders/${result.sales_order_id}` : "/account"}>View Order</Link>
              </Button>
              <Button className="flex-1 bg-heer-terra hover:bg-heer-terra-dark text-white" onClick={() => closeCart()} data-testid="button-success-continue">
                Continue Shopping
              </Button>
            </div>
          </div>
        )}

        {step === "error" && (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 px-6 py-12 text-center">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center">
              <AlertTriangle className="w-9 h-9 text-red-600" />
            </div>
            <div>
              <p className="font-heading text-heer-text text-lg font-semibold">Payment didn't go through</p>
              <p className="font-body text-sm text-heer-muted mt-1" data-testid="text-error-message">
                {errorMessage || "Please try again."}
              </p>
            </div>
            <div className="flex gap-2 w-full mt-2">
              <Button variant="outline" className="flex-1" onClick={() => setStep("cart")} data-testid="button-error-back">Back to Cart</Button>
              <Button className="flex-1 bg-heer-terra hover:bg-heer-terra-dark text-white" onClick={() => setStep("details")} data-testid="button-error-retry">Try Again</Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}
