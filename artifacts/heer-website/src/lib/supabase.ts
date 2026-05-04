import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    "Missing Supabase environment variables. Ensure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set.",
  );
}

export const supabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey);

// Database type — verified against the live ERP schema (project gtyxjbpbsvzdqfiamnvh)
// on 2026-05-02 by querying the live REST API. Only fields the website actually
// reads/writes are typed; ERP-only columns (godown_id, ship_to_*, journal,
// company_id, etc.) exist on the rows but are intentionally not surfaced here.
export type Database = {
  public: {
    Tables: {
      products: {
        Row: {
          id: string;
          sku: string | null;
          name: string;
          category: string | null;
          unit: string | null;
          purchase_price: number | null;
          selling_price: number | null;
          stock_quantity: number | null;
          low_stock_alert: number | null;
          description: string | null;
          short_description: string | null;
          specs: Record<string, unknown> | null;
          tags: string[] | null;
          show_on_website: boolean;
          image_url: string | null;
          product_type: string | null;
          gemstone_details: Record<string, unknown> | null;
          is_active: boolean;
          direction: string | null;
          weight_grams: number | null;
          total_weight: number | null;
          remaining_weight: number | null;
          weight_unit: string | null;
          company_id: string | null;
          created_at: string;
          updated_at: string;
        };
      };
      // Multi-image gallery for products. The website joins this on every
      // product query and prefers `is_primary` for card thumbnails. Falls back
      // to products.image_url when no rows exist for a product yet.
      product_images: {
        Row: {
          id: string;
          product_id: string;
          url: string;
          alt_text: string | null;
          sort_order: number;
          is_primary: boolean;
          created_at: string;
        };
      };
      product_variants: {
        Row: {
          id: string;
          product_id: string;
          name: string | null;
          sku: string | null;
          stock_quantity: number | null;
          purchase_price: number | null;
          selling_price: number | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
      };
      product_web_meta: {
        Row: {
          id: string;
          product_id: string;
          slug: string;
          tagline: string | null;
          vastu_direction: string[] | null;
          vastu_benefit: string[] | null;
          placement_note: string | null;
          where_to_use: string | null;
          expected_results: string | null;
          is_published: boolean;
          created_at: string;
          updated_at: string;
        };
      };
      // ─── customers is the SOURCE OF TRUTH for the website's "user profile" ───
      // Website users link to a customers row by email. user_profiles in this DB
      // is for ERP staff/admin only (verified: 7 cols, role/display_name/username).
      customers: {
        Row: {
          id: string;
          name: string;
          phone: string | null;
          email: string | null;
          address: string | null;
          address2: string | null;
          city: string | null;
          state: string | null;
          pincode: string | null;
          alt_phone: string | null;
          gstin: string | null;
          category: "B2C" | "B2B" | string | null;
          tags: string[] | null;
          notes: string | null;
          opening_balance: number | null;
          balance: number | null;
          total_revenue: number | null;
          last_interaction: string | null;
          last_interaction_date: string | null;
          is_active: boolean;
          project_status: string | null;
          conversion_stage: string | null;
          project_value: number | null;
          next_followup_date: string | null;
          customer_score: number | null;
          created_at: string;
          updated_at: string;
        };
      };
      customer_rate_cards: {
        Row: {
          id: string;
          customer_id: string;
          product_id: string;
          rate: number;
          effective_from: string | null;   // YYYY-MM-DD
          effective_to: string | null;     // YYYY-MM-DD; null = no end
          is_active: boolean;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
      };
      settings: {
        Row: {
          key: string;
          value: string;
          updated_at: string;
        };
      };
      inquiry_leads: {
        Row: {
          id: string;
          name: string;
          phone: string;
          email: string | null;
          product_id: string | null;
          product_name: string | null;
          message: string | null;
          status: "new" | "read" | "replied" | "closed";
          source: string;
          created_at: string;
        };
      };
      sales_orders: {
        Row: {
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
          delivery_date: string | null;
          status: string;
          subtotal: number | null;
          tax_amount: number | null;
          courier_charges: number | null;
          discount_amount: number | null;
          total_amount: number;
          notes: string | null;
          is_b2b: boolean;
          // Heavy-item flow: when true, the order was created without
          // payment via /api/checkout/quote-request and is awaiting the
          // operator to set courier_charges and invoice separately.
          requires_shipping_quote: boolean | null;
          shipping_quote_status: string | null;
          created_at: string;
          updated_at: string;
        };
      };
      sales_order_items: {
        Row: {
          id: string;
          sales_order_id: string;
          product_id: string;
          product_name: string;
          unit: string | null;
          quantity: number;
          unit_price: number;
          b2b_price: number | null;
          discount_pct: number | null;
          total_price: number;
          variant_id: string | null;
          created_at: string;
        };
      };
      invoices: {
        Row: {
          id: string;
          invoice_number: string;
          sales_order_id: string | null;
          customer_id: string;
          customer_name: string | null;
          invoice_date: string;
          due_date: string | null;
          status: string;
          subtotal: number | null;
          tax_amount: number | null;
          courier_charges: number | null;
          discount_amount: number | null;
          total_amount: number;
          paid_amount: number;
          outstanding_amount: number | null;
          payment_terms: string | null;
          notes: string | null;
          is_b2b: boolean;
          dispatch_status: string | null;
          created_at: string;
          updated_at: string;
        };
      };
      invoice_items: {
        Row: {
          id: string;
          invoice_id: string;
          product_id: string;
          product_name: string;
          description: string | null;
          unit: string | null;
          quantity: number;
          unit_price: number;
          discount_pct: number | null;
          tax_pct: number | null;
          total_price: number;
          variant_id: string | null;
          created_at: string;
        };
      };
      delivery_challans: {
        Row: {
          id: string;
          challan_number: string;
          invoice_id: string | null;
          sales_order_id: string | null;
          customer_id: string;
          customer_name: string | null;
          challan_date: string;
          dispatch_mode: string | null;
          courier_company: string | null;
          tracking_number: string | null;
          status: string;
          notes: string | null;
          is_b2b: boolean;
          created_at: string;
          updated_at: string;
        };
      };
      delivery_challan_items: {
        Row: {
          id: string;
          delivery_challan_id: string;
          product_id: string;
          product_name: string;
          unit: string | null;
          quantity: number;
          unit_price: number | null;
          total_price: number | null;
          discount_pct: number | null;
          variant_id: string | null;
          created_at: string;
        };
      };
      // ERP staff/admin only — website never reads/writes this. Verified columns
      // (only 7): id, role, display_name, email, created_at, updated_at, username.
      user_profiles: {
        Row: {
          id: string;
          email: string;
          username: string | null;
          display_name: string | null;
          role: "admin" | "staff" | string;
          created_at: string;
          updated_at: string;
        };
      };
    };
  };
};
