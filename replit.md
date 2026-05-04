# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM (API server) + Supabase (frontend, also reachable from the API server via `@supabase/supabase-js` service-role client for server-side writes that bypass RLS)
- **Payments**: Razorpay (orders + HMAC signature verification, server-side only)
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

## Artifacts

### heer-website (/)
- **Framework**: React + Vite + Tailwind CSS v4
- **Database**: Supabase (direct client, no API server)
- **Auth**: Supabase Auth via `AuthContext`
- **Routing**: `react-router-dom` v7
- **State**: React Context (`ShoppingModeContext`, `AuthContext`, `CartContext`)
- **Cart**: localStorage-persisted (`heer.cart.v1`); cart drawer + Razorpay checkout
- **Payments**: Razorpay (server-side order creation + signature verification on the API server)
- **UI**: Custom components built on Radix UI primitives (shadcn-style)

#### Pages
- `/` — Home: hero, trust bar, 6-category grid, featured products, how-it-works, vastu directions, Prachi bio
- `/products` — Filterable product listing (category, direction, benefit filters + search, URL param sync)
- `/products/:slug` — Product detail: 2-col layout, tabs (where-to-use/results/placement), price block, inquiry modal
- `/vastu-guide` — 8 expandable direction accordion cards + FAQ accordion
- `/login` — Two-tab login/register with Supabase Auth (no GST capture; signup upserts a `customers` row)
- `/account` — Protected route: profile (backed by `customers` row matched by email), inquiry history, orders / invoices / delivery challans; shows "Admin Settings" link when the matching `user_profiles.role` is `admin` or `staff`
- `/admin/settings` — Admin-only page to toggle `settings.shopping_mode` (ON/OFF) via Supabase RLS-protected upsert

#### Cart & Checkout (Razorpay)
- `CartContext` (`src/context/CartContext.tsx`) — items + open/close drawer state, persisted to localStorage `heer.cart.v1`
- `CartDrawer` (`src/components/shared/CartDrawer.tsx`) — slide-in cart with steps: cart → details → processing → success/error
- `Add to Cart` / `Buy Now` buttons appear on the product detail page only when Shopping Mode is ON, the product has a price, and the visitor is not a B2B account
- `Navbar` shows a cart icon + count badge whenever Shopping Mode is ON
- `Proceed to Checkout` requires login → redirects to `/login` if unauthenticated
- Razorpay checkout.js is loaded lazily from CDN (`src/lib/razorpay.ts`); the public key is returned from the server's order endpoint (no `VITE_RAZORPAY_*` env var needed)

#### Shared Components
- `Layout` — wraps all pages (Navbar + Footer + WhatsApp sticky button)
- `Navbar` — sticky top nav with logo, links, auth state, mobile menu
- `Footer` — branded footer with quick links and contact
- `WhatsAppButton` — sticky bottom-right green button linking to wa.me/918275267680
- `InquiryModal` — saves to `inquiry_leads` + redirects to WhatsApp with pre-filled message
- `ProductCard` — Shopping Mode-aware product card with price display and CTA logic

#### Key Business Logic
- **Shopping Mode**: fetched from `settings.shopping_mode` in Supabase; cached 60s. Currently seeded to `'on'`. Toggled either via `/admin/settings` (admin/staff only) or directly in the Supabase dashboard.
- **Price display**: OFF = no prices everywhere (list + detail show "Price on Request"); ON + B2C = `selling_price`; ON + B2B = `customer_rate_cards.rate` (per customer + product) or "Contact for Price"
- **B2B detection**: `profile.category === "B2B"` (profile = a `customers` row, fetched in `AuthContext` by matching `auth.user.email`)
- **Customer profile source of truth**: `customers` table (matched by email). `user_profiles` is for ERP staff/admin only — the website does NOT use it for the storefront, but `/admin/settings` does a one-off `user_profiles` lookup by email to gate the admin UI.
- **Admin RLS**: `settings_admin_update` / `settings_admin_insert` policies allow `user_profiles.role IN ('admin','staff')` to upsert the `settings` row from the website using the user's JWT (no service-role key on the client).
- **B2B test seed (idempotent in `supabase-migrations.sql`)**: `customers` row `b2btest@heer.test` with `category='B2B'`, plus a `customer_rate_cards` row of ₹21,700 against the canonical W ling Bhairavi Big 2Feet product (or the first active priced product as fallback). B2C list ₹31,000.
- **GST**: not collected or displayed anywhere on the website (the `customers.gstin` column stays for ERP invoicing only).

#### Supabase Tables Used
`products`, `product_web_meta`, `product_variants`, `product_images`, `customers`, `customer_rate_cards`, `settings`, `inquiry_leads`, `sales_orders`, `sales_order_items`, `invoices`, `invoice_items`, `delivery_challans`, `delivery_challan_items`
