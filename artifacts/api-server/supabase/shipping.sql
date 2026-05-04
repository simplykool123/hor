-- ============================================================================
-- HEER website — Weight-based shipping module
-- ============================================================================
--
-- Run this ONCE in the Supabase SQL Editor for project gtyxjbpbsvzdqfiamnvh.
-- Safe to re-run: every step is idempotent.
--
-- What this adds:
--   1. products.weight_grams         — per-product shipping weight in grams
--   2. product_variants.weight_grams — optional override per size/variant
--   3. sales_orders.shipping_weight_grams — recorded weight at the time of
--                                            sale, for reconciliation
--   4. shipping_rates table          — slab-based courier pricing
--   5. settings rows                 — free_shipping_threshold_inr and the
--                                       default_weight_grams_fallback used
--                                       when a product has no weight set
--
-- After running this, fill in real weights for your top products via the
-- table editor (or a one-off UPDATE) before going live. Until a product has
-- a weight, it falls back to default_weight_grams_fallback.
-- ============================================================================

-- 1. Per-product weight ------------------------------------------------------
alter table public.products
  add column if not exists weight_grams int;

comment on column public.products.weight_grams is
  'Estimated shipping weight in grams (item + packing). Null falls back to settings.default_weight_grams_fallback.';

-- 2. Per-variant override ----------------------------------------------------
alter table public.product_variants
  add column if not exists weight_grams int;

comment on column public.product_variants.weight_grams is
  'Optional override for size/variant. Null inherits the parent products.weight_grams.';

-- 3. Sales order weight stamp ------------------------------------------------
alter table public.sales_orders
  add column if not exists shipping_weight_grams int;

comment on column public.sales_orders.shipping_weight_grams is
  'Total shipping weight (grams) computed at checkout. courier_charges holds the matching shipping fee in INR.';

-- 4. Shipping rates slab table ----------------------------------------------
create table if not exists public.shipping_rates (
  id                uuid primary key default gen_random_uuid(),
  label             text not null,
  min_weight_grams  int not null,
  max_weight_grams  int not null,
  rate_inr          numeric(10,2) not null,
  is_active         boolean not null default true,
  sort_order        int not null default 0,
  created_at        timestamptz not null default now(),
  constraint shipping_rates_weight_range_chk check (max_weight_grams >= min_weight_grams),
  constraint shipping_rates_rate_nonneg_chk  check (rate_inr >= 0)
);

create index if not exists shipping_rates_active_idx
  on public.shipping_rates (is_active, min_weight_grams);

alter table public.shipping_rates enable row level security;

-- Public read so the website can show estimated shipping. Only the
-- service-role key (used by the API server) can modify rates.
drop policy if exists "shipping_rates_public_read" on public.shipping_rates;
create policy "shipping_rates_public_read"
  on public.shipping_rates for select
  using (is_active = true);

-- 5. Settings rows -----------------------------------------------------------
-- The existing public.settings table is a simple key/value store. We add two
-- new rows controlling the shipping module. Edit these from the admin UI or
-- directly in the table editor.
insert into public.settings (key, value)
values
  ('free_shipping_threshold_inr', '2000'),
  ('default_weight_grams_fallback', '500')
on conflict (key) do nothing;

-- 6. Seed default slabs (typical Indian courier pricing) --------------------
-- Only seeded if the table is empty, so re-running this script never wipes
-- out custom rates you've already configured.
do $$
begin
  if not exists (select 1 from public.shipping_rates) then
    insert into public.shipping_rates (label, min_weight_grams, max_weight_grams, rate_inr, sort_order) values
      ('Up to 500g',        0,      500,   60.00, 10),
      ('501g – 1kg',        501,    1000,  90.00, 20),
      ('1.01kg – 2kg',      1001,   2000, 150.00, 30),
      ('2.01kg – 5kg',      2001,   5000, 250.00, 40),
      ('5.01kg – 10kg',     5001,  10000, 400.00, 50),
      ('10.01kg – 25kg',   10001,  25000, 750.00, 60),
      ('25.01kg – 50kg',   25001,  50000,1300.00, 70);
  end if;
end
$$;

-- ============================================================================
-- DONE. Verify with:
--   select * from public.shipping_rates order by sort_order;
--   select key, value from public.settings
--     where key in ('free_shipping_threshold_inr','default_weight_grams_fallback');
-- ============================================================================
