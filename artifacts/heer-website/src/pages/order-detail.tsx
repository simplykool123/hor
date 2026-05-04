import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Package, Truck, MapPin, Receipt, ChevronRight } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { Layout } from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

interface OrderItemRow {
  id: string;
  product_id: string;
  product_name: string;
  unit: string | null;
  quantity: number;
  unit_price: number;
  total_price: number;
  bundle_id: string | null;
}

interface OrderDetail {
  id: string;
  so_number: string;
  customer_id: string;
  customer_name: string | null;
  customer_phone: string | null;
  customer_address: string | null;
  customer_city: string | null;
  customer_state: string | null;
  customer_pincode: string | null;
  so_date: string;
  status: string;
  subtotal: number | null;
  tax_amount: number | null;
  courier_charges: number | null;
  discount_amount: number | null;
  total_amount: number;
  notes: string | null;
  // Heavy-item flow: when both are set, the order is awaiting a manual
  // courier quote and no payment was taken yet. Shown as a pill near
  // the status and a notice in the totals block.
  requires_shipping_quote: boolean | null;
  shipping_quote_status: string | null;
  created_at: string;
}

interface ChallanRow {
  id: string;
  challan_number: string;
  challan_date: string;
  dispatch_mode: string | null;
  courier_company: string | null;
  tracking_number: string | null;
  status: string;
}

interface InvoiceRow {
  id: string;
  invoice_number: string;
  invoice_date: string;
  total_amount: number;
  paid_amount: number;
  status: string;
}

const statusColors: Record<string, string> = {
  paid: "bg-emerald-100 text-emerald-700",
  unpaid: "bg-red-100 text-red-700",
  partial: "bg-amber-100 text-amber-700",
  delivered: "bg-emerald-100 text-emerald-700",
  dispatched: "bg-blue-100 text-blue-700",
  pending: "bg-amber-100 text-amber-700",
  draft: "bg-gray-100 text-gray-600",
  confirmed: "bg-blue-100 text-blue-700",
  shipped: "bg-blue-100 text-blue-700",
  cancelled: "bg-red-100 text-red-700",
};

function StatusPill({ status }: { status: string }) {
  const cls = statusColors[status.toLowerCase()] ?? "bg-gray-100 text-gray-600";
  return <span className={`text-xs font-accent font-medium px-2.5 py-1 rounded-full ${cls}`}>{status}</span>;
}

function formatDate(s: string) {
  return new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, profile, loading: authLoading } = useAuth();

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [items, setItems] = useState<OrderItemRow[]>([]);
  const [challans, setChallans] = useState<ChallanRow[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/login", { state: { from: `/account/orders/${id}` } });
    }
  }, [user, authLoading, navigate, id]);

  useEffect(() => {
    if (!id || !profile?.id) return;
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      const { data: ord, error: ordErr } = await supabase
        .from("sales_orders")
        .select("id, so_number, customer_id, customer_name, customer_phone, customer_address, customer_city, customer_state, customer_pincode, so_date, status, subtotal, tax_amount, courier_charges, discount_amount, total_amount, notes, requires_shipping_quote, shipping_quote_status, created_at")
        .eq("id", id!)
        .eq("customer_id", profile!.id)
        .maybeSingle();

      if (cancelled) return;
      if (ordErr || !ord) {
        setError("Order not found or you don't have access to it.");
        setLoading(false);
        return;
      }
      const orderRow = ord as OrderDetail;
      setOrder(orderRow);

      const [{ data: itemsData }, { data: challanData }, { data: invoiceData }] = await Promise.all([
        supabase
          .from("sales_order_items")
          .select("id, product_id, product_name, unit, quantity, unit_price, total_price, bundle_id")
          .eq("sales_order_id", orderRow.id)
          .order("created_at", { ascending: true }),
        supabase
          .from("delivery_challans")
          .select("id, challan_number, challan_date, dispatch_mode, courier_company, tracking_number, status")
          .eq("sales_order_id", orderRow.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("invoices")
          .select("id, invoice_number, invoice_date, total_amount, paid_amount, status")
          .eq("sales_order_id", orderRow.id)
          .order("created_at", { ascending: false }),
      ]);

      if (cancelled) return;
      setItems((itemsData ?? []) as OrderItemRow[]);
      setChallans((challanData ?? []) as ChallanRow[]);
      setInvoices((invoiceData ?? []) as InvoiceRow[]);
      setLoading(false);
    }
    load();
    return () => { cancelled = true; };
  }, [id, profile?.id]);

  if (authLoading || loading) {
    return (
      <Layout>
        <div className="min-h-[60vh] flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-heer-terra border-t-transparent rounded-full animate-spin" />
        </div>
      </Layout>
    );
  }

  if (error || !order) {
    return (
      <Layout>
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-center">
          <h2 className="font-heading text-2xl text-heer-text mb-2">Order not found</h2>
          <p className="font-body text-heer-muted mb-5">{error ?? "We couldn't find that order."}</p>
          <Button asChild variant="outline">
            <Link to="/account">Back to My Account</Link>
          </Button>
        </div>
      </Layout>
    );
  }

  // Group line items by bundle_id so the UI can show "from combo X" sections.
  const bundleGroups = new Map<string, OrderItemRow[]>();
  const standalone: OrderItemRow[] = [];
  for (const it of items) {
    if (it.bundle_id) {
      if (!bundleGroups.has(it.bundle_id)) bundleGroups.set(it.bundle_id, []);
      bundleGroups.get(it.bundle_id)!.push(it);
    } else {
      standalone.push(it);
    }
  }

  const subtotal = order.subtotal ?? 0;
  const tax = order.tax_amount ?? 0;
  const courier = order.courier_charges ?? 0;
  const discount = order.discount_amount ?? 0;

  return (
    <Layout>
      <div className="bg-heer-cream min-h-screen">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <nav className="flex items-center gap-1.5 mb-4 font-body text-xs text-heer-muted">
            <Link to="/account" className="hover:text-heer-terra">My Account</Link>
            <ChevronRight className="w-3 h-3" />
            <span className="text-heer-text font-medium">Order {order.so_number}</span>
          </nav>

          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-1.5 font-accent text-xs text-heer-muted hover:text-heer-terra mb-5"
            data-testid="button-back-account"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </button>

          <div className="bg-white border border-heer-sand rounded-2xl p-6 mb-5">
            <div className="flex items-start justify-between flex-wrap gap-3 mb-4">
              <div>
                <p className="font-accent text-heer-gold text-[10px] uppercase tracking-[0.22em] font-medium mb-1">Order Details</p>
                <h1 className="font-heading text-2xl text-heer-text" data-testid="text-order-number">{order.so_number}</h1>
                <p className="font-body text-heer-muted text-sm mt-1">Placed on {formatDate(order.created_at)}</p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <StatusPill status={order.status} />
                {order.requires_shipping_quote && order.shipping_quote_status === "pending" && (
                  <span
                    className="text-xs font-accent font-medium px-2.5 py-1 rounded-full bg-amber-100 text-amber-800"
                    data-testid="pill-quote-pending"
                  >
                    Awaiting shipping quote
                  </span>
                )}
              </div>
            </div>

            {order.requires_shipping_quote && order.shipping_quote_status === "pending" && (
              <div className="mt-4 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3" data-testid="block-quote-pending-notice">
                <p className="font-accent text-xs text-amber-900 font-semibold mb-1">Heavy parcel — shipping quote pending</p>
                <p className="font-body text-xs text-amber-900/80 leading-snug">
                  No payment has been taken yet. Our team will calculate courier charges for your destination and send you a final invoice. The total below does not include shipping.
                </p>
              </div>
            )}

            {(order.customer_address || order.customer_city) && (
              <>
                <Separator className="my-4" />
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-heer-terra mt-1 shrink-0" />
                  <div>
                    <p className="font-accent text-[11px] uppercase tracking-wider text-heer-muted mb-1">Shipping to</p>
                    <p className="font-body text-sm text-heer-text">{order.customer_name}</p>
                    <p className="font-body text-sm text-heer-text/80">
                      {[order.customer_address, order.customer_city, order.customer_state, order.customer_pincode]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                    {order.customer_phone && (
                      <p className="font-body text-sm text-heer-muted mt-0.5">Phone: {order.customer_phone}</p>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Items */}
          <div className="bg-white border border-heer-sand rounded-2xl p-6 mb-5">
            <h2 className="font-heading text-lg text-heer-text font-semibold mb-4 flex items-center gap-2">
              <Package className="w-4 h-4 text-heer-terra" />
              Items ({items.length})
            </h2>
            <ul className="divide-y divide-heer-sand/60" data-testid="list-order-items">
              {Array.from(bundleGroups.entries()).map(([bundleId, lines]) => (
                <li key={bundleId} className="py-3">
                  <div className="text-[10px] font-accent uppercase tracking-wider text-heer-gold font-semibold mb-2 flex items-center gap-1">
                    <span className="bg-heer-gold/15 px-2 py-0.5 rounded-full">From Combo</span>
                  </div>
                  <ul className="space-y-2 ml-3 border-l-2 border-heer-gold/30 pl-3">
                    {lines.map((it) => (
                      <li key={it.id} className="flex items-center justify-between gap-3" data-testid={`order-item-${it.id}`}>
                        <div className="flex-1 min-w-0">
                          <p className="font-accent text-sm text-heer-text font-medium leading-snug line-clamp-2">{it.product_name}</p>
                          <p className="font-body text-xs text-heer-muted mt-0.5">
                            {it.quantity}{it.unit ? ` ${it.unit}` : ""} × ₹{it.unit_price.toLocaleString("en-IN")}
                          </p>
                        </div>
                        <p className="font-heading text-sm text-heer-terra font-semibold shrink-0">
                          ₹{it.total_price.toLocaleString("en-IN")}
                        </p>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
              {standalone.map((it) => (
                <li key={it.id} className="py-3 flex items-center justify-between gap-3" data-testid={`order-item-${it.id}`}>
                  <div className="flex-1 min-w-0">
                    <p className="font-accent text-sm text-heer-text font-medium leading-snug line-clamp-2">{it.product_name}</p>
                    <p className="font-body text-xs text-heer-muted mt-0.5">
                      {it.quantity}{it.unit ? ` ${it.unit}` : ""} × ₹{it.unit_price.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <p className="font-heading text-sm text-heer-terra font-semibold shrink-0">
                    ₹{it.total_price.toLocaleString("en-IN")}
                  </p>
                </li>
              ))}
            </ul>

            <Separator className="my-4" />
            <div className="space-y-1.5 ml-auto max-w-xs">
              <Row label="Subtotal" value={subtotal} />
              {discount > 0 && <Row label="Discount" value={-discount} />}
              {tax > 0 && <Row label="Tax" value={tax} />}
              {order.requires_shipping_quote && order.shipping_quote_status === "pending" ? (
                <div className="flex items-center justify-between font-body text-sm">
                  <span className="text-heer-muted">Courier</span>
                  <span className="text-amber-700 font-medium">Pending quote</span>
                </div>
              ) : (
                courier > 0 && <Row label="Courier" value={courier} />
              )}
              <Separator className="my-1" />
              <div className="flex items-center justify-between font-heading text-base">
                <span className="text-heer-text font-semibold">
                  {order.requires_shipping_quote && order.shipping_quote_status === "pending" ? "Items Total" : "Total"}
                </span>
                <span className="text-heer-terra font-bold" data-testid="text-order-total">
                  ₹{order.total_amount.toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          </div>

          {/* Invoices */}
          {invoices.length > 0 && (
            <div className="bg-white border border-heer-sand rounded-2xl p-6 mb-5">
              <h2 className="font-heading text-lg text-heer-text font-semibold mb-3 flex items-center gap-2">
                <Receipt className="w-4 h-4 text-heer-terra" />
                Invoices
              </h2>
              <ul className="divide-y divide-heer-sand/60">
                {invoices.map((inv) => (
                  <li key={inv.id}>
                    <Link
                      to={`/invoice/${inv.id}`}
                      className="py-3 flex items-center justify-between gap-3 group"
                      data-testid={`link-invoice-${inv.id}`}
                    >
                      <div>
                        <p className="font-accent text-sm text-heer-text font-medium group-hover:text-heer-terra transition-colors">{inv.invoice_number}</p>
                        <p className="font-body text-xs text-heer-muted mt-0.5">{formatDate(inv.invoice_date)}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p className="font-heading text-heer-text font-semibold text-sm">₹{inv.total_amount.toLocaleString("en-IN")}</p>
                          <StatusPill status={inv.status} />
                        </div>
                        <ChevronRight className="w-4 h-4 text-heer-muted group-hover:text-heer-terra transition-colors" />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Dispatch */}
          {challans.length > 0 ? (
            <div className="bg-white border border-heer-sand rounded-2xl p-6">
              <h2 className="font-heading text-lg text-heer-text font-semibold mb-3 flex items-center gap-2">
                <Truck className="w-4 h-4 text-heer-terra" />
                Dispatch
              </h2>
              <ul className="divide-y divide-heer-sand/60">
                {challans.map((dc) => (
                  <li key={dc.id} className="py-3" data-testid={`order-dispatch-${dc.id}`}>
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div>
                        <p className="font-accent text-sm text-heer-text font-medium">{dc.challan_number}</p>
                        <p className="font-body text-xs text-heer-muted mt-0.5">{formatDate(dc.challan_date)}</p>
                        {(dc.courier_company || dc.dispatch_mode) && (
                          <p className="font-body text-xs text-heer-text/80 mt-1">
                            {dc.courier_company ?? dc.dispatch_mode}
                          </p>
                        )}
                        {dc.tracking_number && (
                          <p className="font-body text-xs text-heer-muted mt-0.5">
                            Tracking: <span className="font-mono text-heer-text">{dc.tracking_number}</span>
                          </p>
                        )}
                      </div>
                      <StatusPill status={dc.status} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="bg-white border border-heer-sand rounded-2xl p-6 text-center">
              <Truck className="w-8 h-8 text-heer-sand mx-auto mb-2" />
              <p className="font-body text-sm text-heer-muted">Dispatch details will appear here once your order ships.</p>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between font-body text-sm">
      <span className="text-heer-muted">{label}</span>
      <span className="text-heer-text">₹{value.toLocaleString("en-IN")}</span>
    </div>
  );
}
