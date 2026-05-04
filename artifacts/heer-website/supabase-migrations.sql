-- =============================================================
-- House of Remedies by HEER — Supabase Migration Scripts
-- Run these in your Supabase SQL editor:
--   Dashboard → SQL Editor → New query → paste → Run
-- Project: gtyxjbpbsvzdqfiamnvh
-- =============================================================

-- 1. SETTINGS TABLE
-- Stores global website configuration (e.g. shopping_mode toggle)
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Insert default shopping_mode = 'off'
INSERT INTO settings (key, value)
VALUES ('shopping_mode', 'off')
ON CONFLICT (key) DO NOTHING;

-- RLS: Anyone can read settings; admins/staff can update via website admin panel
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "settings_public_read" ON settings;
CREATE POLICY "settings_public_read"
  ON settings FOR SELECT
  TO public
  USING (true);

-- Allow authenticated admins/staff to UPDATE settings rows.
-- Matches the logged-in user's email against user_profiles.role.
DROP POLICY IF EXISTS "settings_admin_update" ON settings;
CREATE POLICY "settings_admin_update"
  ON settings FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE lower(user_profiles.email) = lower(auth.jwt() ->> 'email')
        AND user_profiles.role IN ('admin', 'staff')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE lower(user_profiles.email) = lower(auth.jwt() ->> 'email')
        AND user_profiles.role IN ('admin', 'staff')
    )
  );

-- Allow authenticated admins/staff to INSERT settings rows (in case the row is missing).
DROP POLICY IF EXISTS "settings_admin_insert" ON settings;
CREATE POLICY "settings_admin_insert"
  ON settings FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE lower(user_profiles.email) = lower(auth.jwt() ->> 'email')
        AND user_profiles.role IN ('admin', 'staff')
    )
  );

-- Seed the shopping_mode row to "on" so prices are visible to customers.
-- Change to 'off' to hide prices site-wide.
INSERT INTO settings (key, value)
VALUES ('shopping_mode', 'on')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();


-- 2. INQUIRY LEADS TABLE
-- Stores leads submitted from the website's inquiry forms
CREATE TABLE IF NOT EXISTS inquiry_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  product_name TEXT,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'closed')),
  source TEXT NOT NULL DEFAULT 'web',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS: Anyone (including anon) can insert; service_role can read all
ALTER TABLE inquiry_leads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "inquiry_leads_anon_insert" ON inquiry_leads;
CREATE POLICY "inquiry_leads_anon_insert"
  ON inquiry_leads FOR INSERT
  TO public
  WITH CHECK (true);

DROP POLICY IF EXISTS "inquiry_leads_service_read" ON inquiry_leads;
CREATE POLICY "inquiry_leads_service_read"
  ON inquiry_leads FOR SELECT
  TO service_role
  USING (true);

DROP POLICY IF EXISTS "inquiry_leads_own_read" ON inquiry_leads;
CREATE POLICY "inquiry_leads_own_read"
  ON inquiry_leads FOR SELECT
  TO authenticated
  USING (email = (auth.jwt() ->> 'email'));


-- 3. PRODUCT WEB META TABLE
-- Website-specific product content (slugs, Vastu info, taglines)
-- without cluttering the ERP products table
CREATE TABLE IF NOT EXISTS product_web_meta (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  tagline TEXT,
  vastu_direction TEXT[] DEFAULT '{}',
  vastu_benefit TEXT[] DEFAULT '{}',
  placement_note TEXT,
  where_to_use TEXT,
  expected_results TEXT,
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for fast slug and product_id lookups
CREATE INDEX IF NOT EXISTS product_web_meta_slug_idx ON product_web_meta(slug);
CREATE INDEX IF NOT EXISTS product_web_meta_product_id_idx ON product_web_meta(product_id);

-- RLS: Anyone can read published meta; service_role has full access
ALTER TABLE product_web_meta ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "product_web_meta_public_read" ON product_web_meta;
CREATE POLICY "product_web_meta_public_read"
  ON product_web_meta FOR SELECT
  TO public
  USING (is_published = true);

DROP POLICY IF EXISTS "product_web_meta_service_all" ON product_web_meta;
CREATE POLICY "product_web_meta_service_all"
  ON product_web_meta FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);


-- 4. B2B SEED DATA (idempotent)
-- The website detects B2B customers via `customers.category = 'B2B'`
-- (AuthContext fetches the customers row by the auth user's email).
-- Seed one B2B test customer + one customer_rate_cards row so the storefront's
-- B2B pricing path can be exercised end-to-end. Stable UUID = idempotent.
INSERT INTO customers (id, name, email, category)
VALUES (
  'e93e49d8-6dfa-4910-a66e-d3a00b46d48d',
  'B2B Test Customer',
  'b2btest@heer.test',
  'B2B'
)
ON CONFLICT (id) DO UPDATE SET category = 'B2B';

-- Pick the canonical W ling Bhairavi product if present, else the first active
-- priced product as fallback. customer_rate_cards has no unique constraint on
-- (customer_id, product_id) in the ERP schema, so use a NOT EXISTS guard for
-- idempotency instead of ON CONFLICT.
WITH target_product AS (
  SELECT COALESCE(
    (SELECT id FROM products WHERE id = 'c8a17162-7544-419a-aab8-36d5c8fac544'),
    (SELECT id FROM products
       WHERE is_active = true AND selling_price IS NOT NULL AND selling_price > 0
       ORDER BY created_at LIMIT 1)
  ) AS pid
)
INSERT INTO customer_rate_cards (customer_id, product_id, rate)
SELECT 'e93e49d8-6dfa-4910-a66e-d3a00b46d48d', pid, 21700
  FROM target_product
 WHERE pid IS NOT NULL
   AND NOT EXISTS (
     SELECT 1 FROM customer_rate_cards crc
      WHERE crc.customer_id = 'e93e49d8-6dfa-4910-a66e-d3a00b46d48d'
        AND crc.product_id  = (SELECT pid FROM target_product)
   );


-- =============================================================
-- DONE. After running these migrations:
-- 1. The website reads shopping_mode from the settings table
--    (currently seeded to 'on'; toggle from /admin/settings or here)
-- 2. Admins/staff can update shopping_mode via the website /admin/settings page
-- 3. Inquiry leads from the website will be stored
-- 4. You can add web content per product in the ERP (slugs, taglines, Vastu info)
-- 5. customers.category='B2B' on a customer row enables rate-card pricing
--    on the storefront via customer_rate_cards
-- =============================================================
