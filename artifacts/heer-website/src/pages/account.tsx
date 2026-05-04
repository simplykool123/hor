import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  User,
  Phone,
  MapPin,
  Package,
  MessageCircle,
  ShieldCheck,
  LogOut,
  Pencil,
  FileText,
  Truck,
  Mail,
  Receipt,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useShoppingMode } from "@/context/ShoppingModeContext";
import { supabase } from "@/lib/supabase";
import { Layout } from "@/components/layout/Layout";
import { EditProfileDialog } from "@/components/shared/EditProfileDialog";
import { ChangePhoneDialog } from "@/components/shared/ChangePhoneDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";

interface InquiryLead {
  id: string;
  product_name: string | null;
  message: string | null;
  status: "new" | "read" | "replied" | "closed";
  created_at: string;
}

interface SalesOrder {
  id: string;
  so_number: string | null;
  total_amount: number;
  status: string;
  // Heavy-item flow: when both are set the order is awaiting a manual
  // courier quote from the operator and no payment has been taken yet.
  requires_shipping_quote: boolean | null;
  shipping_quote_status: string | null;
  created_at: string;
}

interface InvoiceRow {
  id: string;
  invoice_number: string;
  total_amount: number;
  paid_amount: number;
  status: string;
  invoice_date: string;
  due_date: string | null;
  created_at: string;
}

interface DeliveryChallanRow {
  id: string;
  challan_number: string;
  tracking_number: string | null;
  status: string;
  created_at: string;
}

const statusColors: Record<string, string> = {
  new: "bg-blue-100 text-blue-700",
  read: "bg-indigo-100 text-indigo-700",
  replied: "bg-amber-100 text-amber-700",
  closed: "bg-emerald-100 text-emerald-700",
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

function formatDate(s: string) {
  return new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function StatusPill({ status }: { status: string }) {
  const cls = statusColors[status.toLowerCase()] ?? "bg-gray-100 text-gray-600";
  return (
    <span className={`text-xs font-accent font-medium px-2.5 py-1 rounded-full shrink-0 ${cls}`}>
      {status}
    </span>
  );
}

export default function AccountPage() {
  const { user, profile, loading, signOut } = useAuth();
  const { isShoppingMode } = useShoppingMode();
  const navigate = useNavigate();

  const [inquiries, setInquiries] = useState<InquiryLead[]>([]);
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [challans, setChallans] = useState<DeliveryChallanRow[]>([]);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [changePhoneOpen, setChangePhoneOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      navigate("/login", { state: { from: "/account" } });
    }
  }, [user, loading, navigate]);

  // Check whether this auth user has an admin/staff role in user_profiles
  // (separate from the customers-table profile used elsewhere on this page).
  useEffect(() => {
    if (!user?.email) {
      setIsAdmin(false);
      return;
    }
    let cancelled = false;
    supabase
      .from("user_profiles")
      .select("role")
      .eq("email", user.email)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        const role = (data as { role?: string } | null)?.role;
        setIsAdmin(role === "admin" || role === "staff");
      });
    return () => {
      cancelled = true;
    };
  }, [user?.email]);

  useEffect(() => {
    if (!user?.email) return;
    let cancelled = false;

    async function fetchAll() {
      setDataLoading(true);
      const userEmail = user!.email!;

      // The auth profile IS the customers row. Use its id directly.
      const cId = profile?.id ?? null;
      if (cancelled) return;
      setCustomerId(cId);

      // Inquiries are always tied by email.
      const inquiryReq = supabase
        .from("inquiry_leads")
        .select("id, product_name, message, status, created_at")
        .eq("email", userEmail)
        .order("created_at", { ascending: false })
        .limit(20);

      // Orders / invoices / challans only fetch if we found a matching customer row.
      const ordersReq = cId
        ? supabase
            .from("sales_orders")
            .select("id, so_number, total_amount, status, requires_shipping_quote, shipping_quote_status, created_at")
            .eq("customer_id", cId)
            .order("created_at", { ascending: false })
            .limit(20)
        : Promise.resolve({ data: [] as SalesOrder[] });

      const invoicesReq = cId
        ? supabase
            .from("invoices")
            .select("id, invoice_number, total_amount, paid_amount, status, invoice_date, due_date, created_at")
            .eq("customer_id", cId)
            .order("created_at", { ascending: false })
            .limit(20)
        : Promise.resolve({ data: [] as InvoiceRow[] });

      const challansReq = cId
        ? supabase
            .from("delivery_challans")
            .select("id, challan_number, tracking_number, status, created_at")
            .eq("customer_id", cId)
            .order("created_at", { ascending: false })
            .limit(20)
        : Promise.resolve({ data: [] as DeliveryChallanRow[] });

      const [inqRes, ordRes, invRes, chRes] = await Promise.all([
        inquiryReq,
        ordersReq,
        invoicesReq,
        challansReq,
      ]);

      if (cancelled) return;
      setInquiries(((inqRes.data ?? []) as InquiryLead[]));
      setOrders(((ordRes.data ?? []) as SalesOrder[]));
      setInvoices(((invRes.data ?? []) as InvoiceRow[]));
      setChallans(((chRes.data ?? []) as DeliveryChallanRow[]));
      setDataLoading(false);
    }
    fetchAll();
    return () => {
      cancelled = true;
    };
  }, [user?.email, profile?.id]);

  if (loading) {
    return (
      <Layout>
        <div className="min-h-[60vh] flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-heer-terra border-t-transparent rounded-full animate-spin" />
        </div>
      </Layout>
    );
  }

  if (!user) return null;

  const isB2B = profile?.category === "B2B";
  const displayName = profile?.name ?? user.email?.split("@")[0] ?? "User";

  return (
    <Layout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-8 flex items-end justify-between flex-wrap gap-3">
          <div>
            <h1 className="font-heading text-3xl md:text-4xl text-heer-text">My Account</h1>
            <p className="font-body text-heer-muted mt-1">Manage your profile, orders, and inquiries.</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {isAdmin && (
              <Button
                asChild
                variant="outline"
                className="gap-2 border-heer-terra/30 text-heer-terra hover:bg-heer-terra/5"
                data-testid="button-admin-settings"
              >
                <Link to="/admin/settings">
                  <ShieldCheck className="w-4 h-4" />
                  Admin Settings
                </Link>
              </Button>
            )}
            <Button
              variant="outline"
              className="gap-2"
              onClick={() => setEditOpen(true)}
              data-testid="button-edit-profile"
            >
              <Pencil className="w-4 h-4" />
              Edit Profile
            </Button>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Profile Card */}
          <div className="lg:col-span-1">
            <div className="bg-white border border-heer-sand rounded-2xl p-6 space-y-5" data-testid="card-profile">
              <div className="flex flex-col items-center text-center gap-3">
                <div className="w-20 h-20 bg-gradient-to-br from-heer-stone to-heer-terra/20 rounded-full flex items-center justify-center">
                  <User className="w-9 h-9 text-heer-terra" />
                </div>
                <div>
                  <h2 className="font-heading text-xl text-heer-text" data-testid="text-profile-name">
                    {displayName}
                  </h2>
                  <p className="font-body text-heer-muted text-sm break-all">{user.email}</p>
                </div>
                <div className="flex gap-2 flex-wrap justify-center">
                  <Badge variant={isB2B ? "default" : "secondary"} data-testid="badge-customer-type">
                    {isB2B ? "B2B" : "B2C"}
                  </Badge>
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <DetailRow icon={<Mail className="w-4 h-4" />} value={user.email ?? "—"} testId="text-profile-email" />
                <div className="flex items-center justify-between gap-2">
                  <DetailRow
                    icon={<Phone className="w-4 h-4" />}
                    value={profile?.phone ?? "Add phone"}
                    muted={!profile?.phone}
                    testId="text-profile-phone"
                  />
                  <button
                    type="button"
                    onClick={() => setChangePhoneOpen(true)}
                    className="font-accent text-xs text-heer-terra hover:text-heer-terra-dark hover:underline transition-colors shrink-0"
                    data-testid="button-change-phone"
                  >
                    Change
                  </button>
                </div>
                <DetailRow
                  icon={<MapPin className="w-4 h-4" />}
                  value={
                    profile?.city || profile?.state
                      ? [profile?.city, profile?.state].filter(Boolean).join(", ")
                      : "Add city"
                  }
                  muted={!profile?.city && !profile?.state}
                  testId="text-profile-city"
                />
              </div>

              <Button
                variant="outline"
                className="w-full gap-2 text-red-600 border-red-200 hover:bg-red-50"
                onClick={() => signOut().then(() => navigate("/"))}
                data-testid="button-sign-out"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </Button>
            </div>
          </div>

          {/* Activity Tabs */}
          <div className="lg:col-span-2">
            <Tabs defaultValue={isShoppingMode ? "orders" : "inquiries"} data-testid="tabs-account">
              <TabsList className="mb-5 flex-wrap h-auto">
                {isShoppingMode && (
                  <TabsTrigger value="orders" className="gap-2" data-testid="tab-orders">
                    <Package className="w-4 h-4" /> Orders
                  </TabsTrigger>
                )}
                <TabsTrigger value="invoices" className="gap-2" data-testid="tab-invoices">
                  <Receipt className="w-4 h-4" /> Invoices
                </TabsTrigger>
                <TabsTrigger value="deliveries" className="gap-2" data-testid="tab-deliveries">
                  <Truck className="w-4 h-4" /> Deliveries
                </TabsTrigger>
                <TabsTrigger value="inquiries" className="gap-2" data-testid="tab-inquiries">
                  <MessageCircle className="w-4 h-4" /> Inquiries
                </TabsTrigger>
              </TabsList>

              {/* Orders */}
              {isShoppingMode && (
                <TabsContent value="orders">
                  {dataLoading ? (
                    <SkeletonList />
                  ) : orders.length === 0 ? (
                    <EmptyState
                      icon={<Package className="w-10 h-10" />}
                      title="No Orders Yet"
                      description={
                        customerId
                          ? "Your order history will appear here once you've made a purchase."
                          : "We don't see a customer record linked to your email yet. Place an order or contact us to set it up."
                      }
                      cta={
                        <Button asChild variant="outline" data-testid="button-browse-products-orders">
                          <Link to="/products">Shop Now</Link>
                        </Button>
                      }
                    />
                  ) : (
                    <div className="space-y-3" data-testid="list-orders">
                      {orders.map((order) => (
                        <Link
                          key={order.id}
                          to={`/account/orders/${order.id}`}
                          className="bg-white border border-heer-sand rounded-xl p-4 flex items-center justify-between gap-3 hover:border-heer-terra/40 hover:shadow-sm transition-all"
                          data-testid={`card-order-${order.id}`}
                        >
                          <div>
                            <p className="font-accent font-medium text-heer-text text-sm">
                              {order.so_number ?? `Order #${order.id.slice(0, 8).toUpperCase()}`}
                            </p>
                            <p className="font-body text-heer-muted text-xs mt-0.5">
                              {formatDate(order.created_at)}
                            </p>
                          </div>
                          <div className="text-right space-y-1">
                            <p className="font-accent font-semibold text-heer-terra text-base" data-testid={`text-order-amount-${order.id}`}>
                              ₹{order.total_amount.toLocaleString("en-IN")}
                            </p>
                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              <StatusPill status={order.status} />
                              {order.requires_shipping_quote && order.shipping_quote_status === "pending" && (
                                <span
                                  className="text-[10px] font-accent font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-800"
                                  data-testid={`pill-quote-pending-${order.id}`}
                                >
                                  Awaiting shipping quote
                                </span>
                              )}
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </TabsContent>
              )}

              {/* Invoices */}
              <TabsContent value="invoices">
                {dataLoading ? (
                  <SkeletonList />
                ) : invoices.length === 0 ? (
                  <EmptyState
                    icon={<Receipt className="w-10 h-10" />}
                    title="No Invoices Yet"
                    description="Once an invoice is generated for your account it'll appear here."
                  />
                ) : (
                  <div className="space-y-3" data-testid="list-invoices">
                    {invoices.map((inv) => {
                      const balance = inv.total_amount - inv.paid_amount;
                      return (
                        <Link
                          key={inv.id}
                          to={`/invoice/${inv.id}`}
                          className="bg-white border border-heer-sand rounded-xl p-4 flex items-start justify-between gap-3 hover:border-heer-terra/40 hover:shadow-sm transition-all"
                          data-testid={`card-invoice-${inv.id}`}
                        >
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <FileText className="w-5 h-5 text-heer-terra mt-0.5 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="font-accent font-medium text-heer-text text-sm truncate">
                                {inv.invoice_number}
                              </p>
                              <p className="font-body text-heer-muted text-xs mt-0.5">
                                Issued {formatDate(inv.invoice_date ?? inv.created_at)}
                                {inv.due_date && ` · Due ${formatDate(inv.due_date)}`}
                              </p>
                            </div>
                          </div>
                          <div className="text-right space-y-1 shrink-0">
                            <p className="font-accent font-semibold text-heer-text text-base">
                              ₹{inv.total_amount.toLocaleString("en-IN")}
                            </p>
                            {balance > 0 && (
                              <p className="font-body text-xs text-red-600">
                                ₹{balance.toLocaleString("en-IN")} due
                              </p>
                            )}
                            <StatusPill status={inv.status} />
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </TabsContent>

              {/* Deliveries */}
              <TabsContent value="deliveries">
                {dataLoading ? (
                  <SkeletonList />
                ) : challans.length === 0 ? (
                  <EmptyState
                    icon={<Truck className="w-10 h-10" />}
                    title="No Deliveries Yet"
                    description="Track your shipments here once they're dispatched."
                  />
                ) : (
                  <div className="space-y-3" data-testid="list-deliveries">
                    {challans.map((dc) => (
                      <div
                        key={dc.id}
                        className="bg-white border border-heer-sand rounded-xl p-4 flex items-start justify-between gap-3"
                        data-testid={`card-delivery-${dc.id}`}
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <Truck className="w-5 h-5 text-heer-terra mt-0.5 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="font-accent font-medium text-heer-text text-sm truncate">
                              {dc.challan_number}
                            </p>
                            <p className="font-body text-heer-muted text-xs mt-0.5">
                              {formatDate(dc.created_at)}
                            </p>
                            {dc.tracking_number && (
                              <p className="font-body text-heer-muted text-xs mt-0.5">
                                Tracking: <span className="font-mono text-heer-text">{dc.tracking_number}</span>
                              </p>
                            )}
                          </div>
                        </div>
                        <StatusPill status={dc.status} />
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              {/* Inquiries */}
              <TabsContent value="inquiries">
                {dataLoading ? (
                  <SkeletonList />
                ) : inquiries.length === 0 ? (
                  <EmptyState
                    icon={<MessageCircle className="w-10 h-10" />}
                    title="No Inquiries Yet"
                    description="Browse our products and send an inquiry for anything you're interested in."
                    cta={
                      <Button asChild variant="outline" data-testid="button-browse-products">
                        <Link to="/products">Browse Products</Link>
                      </Button>
                    }
                  />
                ) : (
                  <div className="space-y-3" data-testid="list-inquiries">
                    {inquiries.map((inq) => (
                      <div
                        key={inq.id}
                        className="bg-white border border-heer-sand rounded-xl p-4 flex items-start justify-between gap-3"
                        data-testid={`card-inquiry-${inq.id}`}
                      >
                        <div className="flex-1 min-w-0">
                          <p className="font-accent font-medium text-heer-text text-sm truncate">
                            {inq.product_name ?? "General Inquiry"}
                          </p>
                          {inq.message && (
                            <p className="font-body text-heer-muted text-xs mt-0.5 line-clamp-2">{inq.message}</p>
                          )}
                          <p className="font-body text-heer-muted text-xs mt-1">{formatDate(inq.created_at)}</p>
                        </div>
                        <StatusPill status={inq.status} />
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>

      <EditProfileDialog open={editOpen} onOpenChange={setEditOpen} />
      <ChangePhoneDialog open={changePhoneOpen} onOpenChange={setChangePhoneOpen} />
    </Layout>
  );
}

function DetailRow({
  icon,
  value,
  muted,
  testId,
}: {
  icon: React.ReactNode;
  value: string;
  muted?: boolean;
  testId?: string;
}) {
  return (
    <div
      className={`flex items-center gap-2.5 font-body text-sm ${muted ? "text-heer-muted/60 italic" : "text-heer-muted"}`}
      data-testid={testId}
    >
      <span className="text-heer-terra shrink-0">{icon}</span>
      <span className="truncate">{value}</span>
    </div>
  );
}

function SkeletonList() {
  return (
    <div className="space-y-3">
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-20 bg-white border border-heer-sand rounded-xl animate-pulse" />
      ))}
    </div>
  );
}

function EmptyState({
  icon,
  title,
  description,
  cta,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  cta?: React.ReactNode;
}) {
  return (
    <div className="text-center py-12 bg-white border border-heer-sand rounded-2xl">
      <div className="text-heer-sand mx-auto mb-3 w-fit">{icon}</div>
      <h3 className="font-heading text-heer-text text-lg mb-1">{title}</h3>
      <p className="font-body text-heer-muted text-sm mb-4 max-w-sm mx-auto px-4">{description}</p>
      {cta}
    </div>
  );
}
