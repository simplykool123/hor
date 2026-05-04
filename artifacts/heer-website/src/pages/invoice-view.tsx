import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Printer, FileX } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { Layout } from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { rupeesInWords } from "@/lib/number-to-words";

interface CompanySettings {
  name: string;
  tagline: string | null;
  address1: string | null;
  address2: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  phone: string | null;
  email: string | null;
  bank_name: string | null;
  account_number: string | null;
  ifsc_code: string | null;
  account_holder: string | null;
  footer_note: string | null;
  gstin: string | null;
}

interface InvoiceRow {
  id: string;
  invoice_number: string;
  customer_id: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  customer_address: string | null;
  customer_address2: string | null;
  customer_city: string | null;
  customer_state: string | null;
  customer_pincode: string | null;
  invoice_date: string;
  due_date: string | null;
  status: string;
  subtotal: number;
  tax_amount: number;
  courier_charges: number;
  discount_amount: number;
  total_amount: number;
  paid_amount: number;
  outstanding_amount: number;
  payment_terms: string | null;
  notes: string | null;
}

interface InvoiceItemRow {
  id: string;
  product_name: string;
  description: string | null;
  unit: string | null;
  quantity: number;
  unit_price: number;
  total_price: number;
}

function formatDate(d: string | null | undefined): string {
  if (!d) return "—";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).replace(/ /g, "-");
}

function inr(n: number): string {
  return "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function joinAddress(...parts: (string | null | undefined)[]): string {
  return parts
    .map((p) => (p ?? "").trim())
    .filter(Boolean)
    .join(", ");
}

export default function InvoiceViewPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [company, setCompany] = useState<CompanySettings | null>(null);
  const [invoice, setInvoice] = useState<InvoiceRow | null>(null);
  const [items, setItems] = useState<InvoiceItemRow[]>([]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/login?redirect=" + encodeURIComponent(`/invoice/${id ?? ""}`));
      return;
    }
    if (!id) return;

    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);

      // Resolve customer ids visible to this auth user (matches account.tsx pattern: by phone + email)
      const phone = user.phone ? user.phone : null;
      const email = user.email ? user.email : null;
      const orFilters: string[] = [];
      if (phone) orFilters.push(`phone.eq.${phone}`);
      if (email) orFilters.push(`email.eq.${email}`);
      let allowedCustomerIds: string[] = [];
      if (orFilters.length) {
        const { data: custs } = await supabase
          .from("customers")
          .select("id")
          .or(orFilters.join(","));
        allowedCustomerIds = (custs ?? []).map((c: { id: string }) => c.id);
      }

      const [companyRes, invRes] = await Promise.all([
        supabase
          .from("company_settings")
          .select(
            "name, tagline, address1, address2, city, state, pincode, phone, email, bank_name, account_number, ifsc_code, account_holder, footer_note, gstin",
          )
          .order("id", { ascending: true })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("invoices")
          .select(
            "id, invoice_number, customer_id, customer_name, customer_phone, customer_address, customer_address2, customer_city, customer_state, customer_pincode, invoice_date, due_date, status, subtotal, tax_amount, courier_charges, discount_amount, total_amount, paid_amount, outstanding_amount, payment_terms, notes",
          )
          .eq("id", id)
          .maybeSingle(),
      ]);

      if (cancelled) return;

      if (invRes.error || !invRes.data) {
        setError("Invoice not found.");
        setLoading(false);
        return;
      }

      const inv = invRes.data as InvoiceRow;

      // Auth check: invoice's customer must belong to the signed-in user
      if (!inv.customer_id || !allowedCustomerIds.includes(inv.customer_id)) {
        setError("You don't have access to this invoice.");
        setLoading(false);
        return;
      }

      const { data: itemsData } = await supabase
        .from("invoice_items")
        .select("id, product_name, description, unit, quantity, unit_price, total_price")
        .eq("invoice_id", inv.id)
        .order("created_at", { ascending: true });

      if (cancelled) return;

      setCompany((companyRes.data as CompanySettings | null) ?? null);
      setInvoice(inv);
      setItems((itemsData ?? []) as InvoiceItemRow[]);
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [id, user, authLoading, navigate]);

  if (authLoading || loading) {
    return (
      <Layout>
        <div className="bg-heer-cream min-h-screen py-10">
          <div className="container mx-auto px-4 max-w-4xl">
            <div className="h-6 w-40 bg-heer-sand/60 rounded mb-4 animate-pulse" />
            <div className="bg-white border border-heer-sand rounded-2xl p-8 h-[600px] animate-pulse" />
          </div>
        </div>
      </Layout>
    );
  }

  if (error || !invoice) {
    return (
      <Layout>
        <div className="bg-heer-cream min-h-screen py-16">
          <div className="container mx-auto px-4 max-w-xl text-center">
            <FileX className="w-12 h-12 text-heer-muted mx-auto mb-3" />
            <h1 className="font-heading text-2xl text-heer-text font-semibold mb-2">Invoice Unavailable</h1>
            <p className="font-body text-sm text-heer-muted mb-5">{error ?? "We couldn't load this invoice."}</p>
            <Button asChild variant="outline">
              <Link to="/account">Back to Account</Link>
            </Button>
          </div>
        </div>
      </Layout>
    );
  }

  const billFromAddress = joinAddress(
    company?.address1,
    company?.address2,
    company?.city,
    company?.state,
    company?.pincode,
  );

  const billToAddress = joinAddress(
    invoice.customer_address,
    invoice.customer_address2,
    invoice.customer_city,
    invoice.customer_state,
    invoice.customer_pincode,
  );

  const balanceDue = Math.max(0, (invoice.outstanding_amount ?? invoice.total_amount - invoice.paid_amount));

  return (
    <Layout>
      <div className="bg-heer-cream min-h-screen py-8 print:bg-white print:py-0">
        <div className="container mx-auto px-4 max-w-4xl">
          {/* Action bar (hidden on print) */}
          <div className="flex items-center justify-between mb-4 print:hidden">
            <Button asChild variant="ghost" size="sm" data-testid="link-back">
              <Link to="/account" className="text-heer-text">
                <ArrowLeft className="w-4 h-4 mr-1" /> Back
              </Link>
            </Button>
            <Button
              onClick={() => window.print()}
              className="bg-heer-terra hover:bg-heer-terra/90 text-white"
              data-testid="button-print-invoice"
            >
              <Printer className="w-4 h-4 mr-2" /> Download / Print
            </Button>
          </div>

          {/* Invoice sheet */}
          <div
            id="invoice-sheet"
            className="bg-white border border-heer-sand rounded-2xl shadow-sm p-8 sm:p-12 print:border-0 print:rounded-none print:shadow-none print:p-0"
            data-testid="invoice-sheet"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-6 mb-6">
              <div className="min-w-0 flex-1">
                <h1
                  className="font-heading text-2xl sm:text-3xl font-bold text-heer-terra uppercase tracking-tight"
                  data-testid="text-company-name"
                >
                  {company?.name ?? "—"}
                </h1>
                {company?.tagline && (
                  <p className="font-body text-sm text-heer-text/80 mt-1">{company.tagline}</p>
                )}
                {billFromAddress && (
                  <p className="font-body text-xs text-heer-text/70 mt-2 max-w-md leading-relaxed">{billFromAddress}</p>
                )}
                <p className="font-body text-xs text-heer-text/70 mt-1">
                  {company?.phone}
                  {company?.email ? <span className="ml-3">{company.email}</span> : null}
                </p>
              </div>
              <div className="text-right shrink-0">
                <h2 className="font-heading text-2xl sm:text-3xl font-bold text-heer-text tracking-wider">INVOICE</h2>
                <p
                  className="font-accent text-sm text-heer-terra font-semibold mt-1"
                  data-testid="text-invoice-number"
                >
                  #{invoice.invoice_number}
                </p>
                <p className="font-body text-xs text-heer-text/70 mt-1">Date: {formatDate(invoice.invoice_date)}</p>
                {invoice.due_date && (
                  <p className="font-body text-xs text-heer-text/70">Due: {formatDate(invoice.due_date)}</p>
                )}
              </div>
            </div>

            <hr className="border-t-2 border-heer-terra/70 mb-6" />

            {/* Bill From / Bill To */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 mb-8">
              <div data-testid="block-bill-from">
                <p className="font-accent text-[11px] uppercase tracking-wider text-heer-muted font-semibold mb-2">
                  Bill From
                </p>
                <p className="font-heading text-base text-heer-text font-semibold">{company?.name ?? "—"}</p>
                {company?.tagline && (
                  <p className="font-body text-xs text-heer-text/70 mt-0.5">{company.tagline}</p>
                )}
                {billFromAddress && (
                  <p className="font-body text-xs text-heer-text/80 mt-1.5 leading-relaxed">{billFromAddress}</p>
                )}
                {company?.phone && <p className="font-body text-xs text-heer-text/80 mt-1">{company.phone}</p>}
                {company?.email && <p className="font-body text-xs text-heer-text/80">{company.email}</p>}
                {company?.gstin && (
                  <p className="font-body text-xs text-heer-text/80 mt-1">GSTIN: {company.gstin}</p>
                )}
              </div>
              <div data-testid="block-bill-to">
                <p className="font-accent text-[11px] uppercase tracking-wider text-heer-muted font-semibold mb-2">
                  Bill To
                </p>
                <p className="font-heading text-base text-heer-text font-semibold">
                  {invoice.customer_name ?? "—"}
                </p>
                {invoice.customer_phone && (
                  <p className="font-body text-xs text-heer-text/80 mt-1">{invoice.customer_phone}</p>
                )}
                {billToAddress && (
                  <p className="font-body text-xs text-heer-text/80 mt-1 leading-relaxed">{billToAddress}</p>
                )}
              </div>
            </div>

            {/* Items table */}
            <div className="mb-6 overflow-x-auto">
              <table className="w-full text-sm" data-testid="table-items">
                <thead>
                  <tr className="border-b border-heer-sand text-heer-muted">
                    <th className="font-accent text-[11px] uppercase tracking-wider font-semibold text-left py-2.5 pr-3 w-10">
                      #
                    </th>
                    <th className="font-accent text-[11px] uppercase tracking-wider font-semibold text-left py-2.5 pr-3">
                      Item Description
                    </th>
                    <th className="font-accent text-[11px] uppercase tracking-wider font-semibold text-center py-2.5 px-3 w-20">
                      Unit
                    </th>
                    <th className="font-accent text-[11px] uppercase tracking-wider font-semibold text-center py-2.5 px-3 w-20">
                      Qty
                    </th>
                    <th className="font-accent text-[11px] uppercase tracking-wider font-semibold text-right py-2.5 px-3 w-28">
                      Rate
                    </th>
                    <th className="font-accent text-[11px] uppercase tracking-wider font-semibold text-right py-2.5 pl-3 w-28">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="font-body text-sm text-heer-muted text-center py-6">
                        No line items recorded for this invoice.
                      </td>
                    </tr>
                  ) : (
                    items.map((it, idx) => (
                      <tr key={it.id} className="border-b border-heer-sand/50 align-top">
                        <td className="font-body text-sm text-heer-text py-3 pr-3">{idx + 1}</td>
                        <td className="font-body text-sm text-heer-text py-3 pr-3">
                          <div>{it.product_name}</div>
                          {it.description && (
                            <div className="text-xs text-heer-muted mt-0.5">{it.description}</div>
                          )}
                        </td>
                        <td className="font-body text-sm text-heer-text text-center py-3 px-3">{it.unit ?? "—"}</td>
                        <td className="font-body text-sm text-heer-text text-center py-3 px-3 tabular-nums">
                          {Number(it.quantity).toLocaleString("en-IN")}
                        </td>
                        <td className="font-body text-sm text-heer-text text-right py-3 px-3 tabular-nums">
                          {inr(it.unit_price)}
                        </td>
                        <td className="font-accent text-sm text-heer-text font-semibold text-right py-3 pl-3 tabular-nums">
                          {inr(it.total_price)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="flex justify-end mb-6">
              <div className="w-full sm:w-80 space-y-2">
                <SummaryRow label="Subtotal" value={inr(invoice.subtotal)} />
                {invoice.discount_amount > 0 && (
                  <SummaryRow label="Discount" value={"−" + inr(invoice.discount_amount)} />
                )}
                {invoice.tax_amount > 0 && <SummaryRow label="Tax" value={inr(invoice.tax_amount)} />}
                {invoice.courier_charges > 0 && (
                  <SummaryRow label="Courier" value={inr(invoice.courier_charges)} />
                )}
                <div className="flex items-center justify-between py-1">
                  <span className="font-heading text-base text-heer-text font-semibold">Total Amount</span>
                  <span
                    className="font-accent text-base text-heer-text font-semibold tabular-nums"
                    data-testid="text-total-amount"
                  >
                    {inr(invoice.total_amount)}
                  </span>
                </div>
                {invoice.paid_amount > 0 && (
                  <SummaryRow label="Paid" value={inr(invoice.paid_amount)} />
                )}
                <div className="flex items-center justify-between pt-1.5 border-t border-heer-sand">
                  <span className="font-heading text-base text-heer-terra font-bold">Balance Due</span>
                  <span
                    className="font-accent text-base text-heer-terra font-bold tabular-nums"
                    data-testid="text-balance-due"
                  >
                    {inr(balanceDue)}
                  </span>
                </div>
              </div>
            </div>

            {/* Amount in words */}
            <div
              className="border border-heer-terra/40 rounded-lg px-4 py-2.5 mb-6"
              data-testid="block-amount-words"
            >
              <span className="font-accent text-xs text-heer-terra font-semibold">Amount in Words: </span>
              <span className="font-body text-sm text-heer-text">{rupeesInWords(invoice.total_amount)}</span>
            </div>

            {/* Bank details + signature */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-6">
              {(company?.bank_name || company?.account_number || company?.ifsc_code) && (
                <div className="border border-heer-sand rounded-lg p-4" data-testid="block-bank">
                  <p className="font-accent text-[11px] uppercase tracking-wider text-heer-muted font-semibold mb-2.5">
                    Bank Details
                  </p>
                  <dl className="space-y-1.5 text-xs font-body">
                    {company?.bank_name && (
                      <BankRow label="Bank" value={company.bank_name} />
                    )}
                    {company?.account_number && (
                      <BankRow label="Account No." value={company.account_number.trim()} />
                    )}
                    {company?.ifsc_code && (
                      <BankRow label="IFSC Code" value={company.ifsc_code} />
                    )}
                    {invoice.payment_terms && (
                      <BankRow label="Payment Terms" value={invoice.payment_terms} />
                    )}
                  </dl>
                </div>
              )}
              <div className="border border-heer-sand rounded-lg p-4" data-testid="block-signature">
                <p className="font-accent text-[11px] uppercase tracking-wider text-heer-muted font-semibold mb-3">
                  Authorized Signature
                </p>
                <div className="border-b border-heer-text/40 h-8 mb-2" />
                <p className="font-heading text-sm text-heer-text font-semibold">
                  {company?.account_holder ?? company?.name ?? "—"}
                </p>
                {company?.tagline && (
                  <p className="font-body text-xs text-heer-text/70 mt-0.5">{company.tagline}</p>
                )}
              </div>
            </div>

            {/* Footer */}
            {company?.footer_note && (
              <p className="font-body text-xs text-heer-muted text-center pt-3 border-t border-heer-sand/60">
                {company.footer_note}
              </p>
            )}
          </div>
        </div>
      </div>

      <style>{`
        @media print {
          @page { size: A4; margin: 14mm; }
          body { background: #fff !important; }
          header, footer, nav, .print\\:hidden { display: none !important; }
        }
      `}</style>
    </Layout>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between font-body text-sm">
      <span className="text-heer-muted">{label}</span>
      <span className="text-heer-text tabular-nums">{value}</span>
    </div>
  );
}

function BankRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-heer-muted">{label}</dt>
      <dd className="text-heer-text font-medium text-right">{value}</dd>
    </div>
  );
}
