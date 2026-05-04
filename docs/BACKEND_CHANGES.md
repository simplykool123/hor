# HEER — Backend & ERP Changes Required

This document tracks every change to the **database**, **API server**, and the **ERP admin app** that the HEER website depends on. Anything marked **[DONE]** is already shipped on the website. Anything marked **[ERP TODO]** must be implemented in the ERP admin before the corresponding website feature becomes useful.

---

## 1. Database schema

### 1.1 Existing dependencies (already used by the website)

| Table | Purpose | Notes |
|---|---|---|
| `products` | Catalog | Website filters on `is_active = true AND show_on_website = true`. Reads `selling_price`, `short_description`, `specs`, `tags`, `direction`, `category`, `unit`, `image_url`, `stock_quantity`. |
| `product_images` | Multi-image gallery | Sorted by `is_primary DESC, sort_order ASC`. Falls back to `products.image_url` if empty. |
| `product_web_meta` | Web-only metadata | `slug`, `tagline`, `vastu_direction[]`, `vastu_benefit[]`, `seo_title`, `seo_description`. |
| `customers` | Customer master | Web signup auto-creates a row keyed by lowercase email. `category = 'B2B'` unlocks rate cards. |
| `customer_rate_cards` | B2B contract pricing | Filtered by `customer_id`, `is_active`, `effective_from <= today`, `effective_to >= today` (NULLs treated as open-ended). |
| `inquiry_leads` | Product inquiries | Status: `new \| read \| replied \| closed`. |
| `sales_orders`, `sales_order_items` | Orders | Created by `/api/razorpay/verify` after successful payment. Visible on customer's account page. |
| `invoices`, `invoice_items` | Invoices | Visible on customer's account page (read-only). |
| `delivery_challans` | Courier / dispatch record per invoice | Has `courier_company`, `tracking_number`, `dispatch_mode`, `status`, ship-to fields. Joined via `invoices.delivery_challan_id`. |
| `dispatches` | Higher-level dispatch grouping | Currently empty; `delivery_challans.dispatch_id` FKs into it. The website does NOT depend on this table — it reads from `delivery_challans` directly. |
| `settings` | Master switches | `shopping_mode` (on/off), `website_open` (on/off). |

### 1.2 NEW — Combo / Bundle Offers

#### `product_bundles`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK default gen_random_uuid() | |
| `name` | text NOT NULL | "Vastu Starter Pack" |
| `slug` | text UNIQUE NOT NULL | URL slug |
| `short_description` | text | Tagline used on cards |
| `description` | text | Long description on detail page |
| `image_url` | text | Hero image |
| `bundle_price` | numeric(12,2) NOT NULL | What customer pays |
| `mrp` | numeric(12,2) | Optional. If NULL, computed from items × selling_price for strikethrough display |
| `is_active` | boolean default true | ERP master switch |
| `show_on_website` | boolean default false | Publish toggle |
| `valid_from` | timestamptz | NULL = open-ended |
| `valid_to` | timestamptz | NULL = open-ended |
| `sort_order` | int default 0 | Display order |
| `created_at` | timestamptz default now() | |
| `updated_at` | timestamptz default now() | |

#### `product_bundle_items`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK default gen_random_uuid() | |
| `bundle_id` | uuid FK → product_bundles ON DELETE CASCADE | |
| `product_id` | uuid FK → products ON DELETE RESTRICT | |
| `quantity` | int NOT NULL default 1 CHECK (quantity > 0) | |
| `sort_order` | int default 0 | Display order inside the bundle |

Indexes: `(bundle_id)`, `(product_id)`.

#### `sales_order_items` — add nullable `bundle_id`
```sql
ALTER TABLE sales_order_items ADD COLUMN IF NOT EXISTS bundle_id uuid REFERENCES product_bundles(id);
```
Stamped on each line item that came from a bundle, so reports can credit revenue back to the combo.

#### RLS policies
- Anon (website) may `SELECT` from `product_bundles` and `product_bundle_items` only when `is_active = true AND show_on_website = true AND (valid_from IS NULL OR valid_from <= now()) AND (valid_to IS NULL OR valid_to >= now())`.
- Service role has full access (used by API + ERP).

### 1.3 RECOMMENDED — small fixes

| Change | Why |
|---|---|
| `ALTER TABLE customers ADD COLUMN signup_source text` | Website signup payload sends this; column doesn't exist yet, so origin can't be tracked. |
| `dispatches` table — add columns `invoice_id uuid`, `courier_name text`, `tracking_number text`, `dispatched_at timestamptz`, `delivered_at timestamptz`, `status text` | Currently empty; needs minimum fields so the website can show "Shipped via XYZ, tracking #12345." |

### 1.4 NICE-TO-HAVE — for later phases

| Table | Purpose |
|---|---|
| `wishlists`, `wishlist_items` | Server-side wishlist sync (today the website uses localStorage). |
| `customer_addresses` | Multiple shipping addresses per customer. |
| `product_reviews` | Star ratings & reviews. |
| `coupons`, `coupon_redemptions` | Promo codes at checkout. |

---

## 2. API server changes (`artifacts/api-server`)

### 2.1 `/api/razorpay/order` — accept bundles
Cart items now have **two shapes**:
```ts
type CartItem =
  | { product_id: string; quantity: number }
  | { bundle_id: string; quantity: number };
```
Server-side authoritative pricing:
- `product_id` → `products.selling_price` (or `customer_rate_cards.rate` if B2B and a card exists).
- `bundle_id` → `product_bundles.bundle_price`. Validates `is_active`, `show_on_website`, and date window.

### 2.2 `/api/razorpay/verify` — expand bundles
On successful verification, every item in the bundle is inserted into `sales_order_items` with `bundle_id` stamped. The bundle's contents are looked up server-side from `product_bundle_items`. Notes field includes the bundle name(s) for traceability.

### 2.3 Other
- Existing security model unchanged: Bearer JWT required on both endpoints, prices never trusted from client, idempotent on `razorpay_payment_id`, 503 when keys missing, 401 when token missing/invalid.

---

## 3. ERP admin app — TODO

### 3.1 Bundles section [ERP TODO]
- New "Bundles" sidebar item.
- List view with name, items, bundle price, MRP, active/published toggles.
- Editor form:
  - Name, slug (auto from name), short description, description.
  - Image upload (uses existing `product-images` bucket; subfolder `bundles/`).
  - Bundle price, optional MRP, valid_from / valid_to.
  - Multi-select products + quantity per item.
  - Toggles: `is_active`, `show_on_website`.
  - Sort order.
- Delete with confirmation (cascades to `product_bundle_items`).

### 3.2 Sales order screen [ERP TODO]
- When viewing/creating a sales order with line items that have `bundle_id`, group them visually under the bundle name. Total still equals sum of line items so accounting stays correct.

### 3.3 Dispatch screen [ERP TODO]
- The website Invoices tab will show dispatch info once `dispatches` rows exist. Need ERP UI to create a dispatch row linked to an invoice, with courier name, tracking number, dispatched date, delivered date, status.

### 3.4 Reports [ERP TODO]
- Revenue by bundle: sum `sales_order_items.total_price` grouped by `bundle_id`.

---

## 4. Website features status

| Feature | Status |
|---|---|
| Product catalog with filters (category, vastu direction, vastu benefit, search) | [DONE] |
| Multi-image gallery with primary, sort_order, fallback to legacy `image_url` | [DONE] |
| Pinch-zoom + swipe lightbox on mobile | [DONE] |
| Cart with localStorage persistence + slide-in drawer | [DONE] |
| Razorpay checkout with server-authoritative pricing | [DONE — needs RAZORPAY keys in env] |
| B2B rate-card pricing with MRP strikethrough + Save % | [DONE] |
| Shopping mode toggle (cart on/off) | [DONE] |
| Website-open toggle (maintenance page) | [DONE] |
| Customer account: profile / orders / invoices / inquiries | [DONE] |
| Combo offers — listing, detail, cart, checkout | [DONE — pending bundle data in ERP] |
| Sort + price-range filter on product listing | [DONE] |
| Order detail page (view items + dispatch) | [DONE] |
| Wishlist (localStorage v1) | [DONE] |
| Stock-out badge on out-of-stock products | [DONE] |
| Featured rail on home | [DONE] |
| Invoice PDF viewer | Pending sample PDF from client |

---

## 5. Environment variables

| Variable | Where | Required for |
|---|---|---|
| `SUPABASE_URL` | api-server, website | All |
| `SUPABASE_SERVICE_ROLE_KEY` | api-server only | DB writes from server |
| `VITE_SUPABASE_URL` | website | Client SDK |
| `VITE_SUPABASE_ANON_KEY` | website | Client SDK |
| `RAZORPAY_KEY_ID` | **api-server (MISSING)** | Checkout |
| `RAZORPAY_KEY_SECRET` | **api-server (MISSING)** | Checkout |
| `VITE_RAZORPAY_KEY_ID` | website | Razorpay JS SDK |

---

## 6. Acceptance checklist

For each combo to go live the operator must:
1. Create the bundle in the ERP admin → Bundles.
2. Add ≥1 product line item.
3. Set `bundle_price` and (optionally) `mrp`.
4. Upload a hero image.
5. Toggle `is_active = true`.
6. Toggle `show_on_website = true`.
7. Optionally set a `valid_from` / `valid_to` window.
8. The bundle then appears at `/bundles` and on the home rail.
