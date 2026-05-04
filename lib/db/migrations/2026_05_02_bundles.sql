-- Combo / bundle offers for the HEER website
-- Idempotent: safe to re-run.

CREATE TABLE IF NOT EXISTS product_bundles (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name              text NOT NULL,
  slug              text NOT NULL UNIQUE,
  short_description text,
  description       text,
  image_url         text,
  bundle_price      numeric(12,2) NOT NULL CHECK (bundle_price >= 0),
  mrp               numeric(12,2) CHECK (mrp IS NULL OR mrp >= 0),
  is_active         boolean NOT NULL DEFAULT true,
  show_on_website   boolean NOT NULL DEFAULT false,
  valid_from        timestamptz,
  valid_to          timestamptz,
  sort_order        int NOT NULL DEFAULT 0,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS product_bundles_published_idx
  ON product_bundles (show_on_website, is_active, sort_order);

CREATE TABLE IF NOT EXISTS product_bundle_items (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bundle_id   uuid NOT NULL REFERENCES product_bundles(id) ON DELETE CASCADE,
  product_id  uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  quantity    int  NOT NULL DEFAULT 1 CHECK (quantity > 0),
  sort_order  int  NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS product_bundle_items_bundle_idx ON product_bundle_items (bundle_id);
CREATE INDEX IF NOT EXISTS product_bundle_items_product_idx ON product_bundle_items (product_id);

-- Stamp every line item that originated from a bundle.
ALTER TABLE sales_order_items
  ADD COLUMN IF NOT EXISTS bundle_id uuid REFERENCES product_bundles(id) ON DELETE SET NULL;

-- updated_at trigger
CREATE OR REPLACE FUNCTION set_updated_at_product_bundles() RETURNS trigger AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_product_bundles_updated_at ON product_bundles;
CREATE TRIGGER trg_product_bundles_updated_at
  BEFORE UPDATE ON product_bundles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_product_bundles();

-- RLS — anon can read only published, currently-valid bundles.
ALTER TABLE product_bundles      ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_bundle_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon read published bundles" ON product_bundles;
CREATE POLICY "anon read published bundles" ON product_bundles
  FOR SELECT
  TO anon, authenticated
  USING (
    is_active = true
    AND show_on_website = true
    AND (valid_from IS NULL OR valid_from <= now())
    AND (valid_to   IS NULL OR valid_to   >= now())
  );

DROP POLICY IF EXISTS "anon read items of published bundles" ON product_bundle_items;
CREATE POLICY "anon read items of published bundles" ON product_bundle_items
  FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM product_bundles b
      WHERE b.id = product_bundle_items.bundle_id
        AND b.is_active = true
        AND b.show_on_website = true
        AND (b.valid_from IS NULL OR b.valid_from <= now())
        AND (b.valid_to   IS NULL OR b.valid_to   >= now())
    )
  );

-- Service role bypasses RLS automatically; no extra grants needed.
