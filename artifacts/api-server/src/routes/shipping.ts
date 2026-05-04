import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import { z } from "zod";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "../lib/supabase-admin";
import { computeShippingQuote, type ShippingLineWeight } from "../lib/shipping";

const router: IRouter = Router();

// Same lightweight token check as razorpay.ts but without the customer
// auto-create — quoting is read-only and we only need to confirm the
// caller is a real signed-in user (so the quote endpoint can't be abused
// as a public weights probe).
async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!isSupabaseAdminConfigured()) {
    res.status(503).json({ error: "supabase_not_configured" });
    return;
  }
  const header = req.header("authorization") ?? req.header("Authorization");
  const match = header?.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({ error: "missing_token" });
    return;
  }
  const sb = getSupabaseAdmin();
  const { data: userResult, error: userErr } = await sb.auth.getUser(match[1]!.trim());
  if (userErr || !userResult?.user) {
    res.status(401).json({ error: "invalid_token" });
    return;
  }
  next();
}

const QuoteItemSchema = z
  .object({
    product_id: z.string().uuid().optional(),
    variant_id: z.string().uuid().optional(),
    bundle_id: z.string().uuid().optional(),
    quantity: z.number().int().positive(),
  })
  .refine((v) => (v.product_id != null) !== (v.bundle_id != null), {
    message: "Each item needs exactly one of product_id or bundle_id",
  });

const QuoteSchema = z.object({
  items: z.array(QuoteItemSchema).min(1).max(50),
});

interface QuoteLine {
  product_id: string | null;
  bundle_id: string | null;
  variant_id: string | null;
  quantity: number;
}

/**
 * POST /api/shipping/quote
 *
 * Returns subtotal, weight, shipping fee, and free-shipping threshold for
 * a cart. The frontend uses this to render the live "Subtotal / Shipping
 * / Total" breakdown and the "₹X away from free shipping" hint before
 * the customer commits to pay.
 *
 * The actual amount charged is recomputed from scratch inside
 * /razorpay/order and /razorpay/verify, so a tampered quote can't lower
 * the price the customer is actually charged.
 */
router.post("/shipping/quote", requireAuth, async (req, res) => {
  const parsed = QuoteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "invalid_request", details: parsed.error.flatten() });
    return;
  }

  const sb = getSupabaseAdmin();
  const items = parsed.data.items as QuoteLine[];

  const productIds = items.filter((i) => i.product_id).map((i) => i.product_id!);
  const variantIds = items.filter((i) => i.variant_id).map((i) => i.variant_id!);
  const bundleIds = items.filter((i) => i.bundle_id).map((i) => i.bundle_id!);

  // ── Load product weights + prices in one query batch ────────────────
  const productMap = new Map<
    string,
    { id: string; selling_price: number | null; weight_grams: number | null }
  >();
  const variantMap = new Map<
    string,
    { id: string; product_id: string; selling_price: number | null; weight_grams: number | null }
  >();

  if (productIds.length > 0) {
    const { data: prods, error } = await sb
      .from("products")
      .select("id, selling_price, weight_grams")
      .in("id", productIds);
    if (error) {
      res.status(500).json({ error: "products_load_failed", message: error.message });
      return;
    }
    for (const p of (prods ?? []) as Array<{
      id: string;
      selling_price: number | null;
      weight_grams: number | null;
    }>) {
      productMap.set(p.id, p);
    }
  }

  if (variantIds.length > 0) {
    const { data: variants, error } = await sb
      .from("product_variants")
      .select("id, product_id, selling_price, weight_grams")
      .in("id", variantIds);
    if (error) {
      res.status(500).json({ error: "variants_load_failed", message: error.message });
      return;
    }
    for (const v of (variants ?? []) as Array<{
      id: string;
      product_id: string;
      selling_price: number | null;
      weight_grams: number | null;
    }>) {
      variantMap.set(v.id, v);
    }
  }

  // Bundles: we need the bundle price (for subtotal) and each child line
  // expanded out — same shape razorpay.ts uses, so the quote shown here
  // matches the amount actually charged at checkout. Critically, child
  // products with NULL weight must flow through as null (not collapsed
  // into a single bundle weight), so the shipping module applies its
  // default-weight fallback per-child rather than once per bundle.
  const bundleMap = new Map<string, { id: string; bundle_price: number | null }>();
  const bundleChildren = new Map<
    string,
    Array<{ product_id: string; quantity: number; weight_grams: number | null }>
  >();

  if (bundleIds.length > 0) {
    const { data: bundles, error: bErr } = await sb
      .from("product_bundles")
      .select("id, bundle_price")
      .in("id", bundleIds);
    if (bErr) {
      res.status(500).json({ error: "bundles_load_failed", message: bErr.message });
      return;
    }
    for (const b of (bundles ?? []) as Array<{ id: string; bundle_price: number | null }>) {
      bundleMap.set(b.id, b);
    }

    const { data: bItems } = await sb
      .from("product_bundle_items")
      .select("bundle_id, product_id, quantity")
      .in("bundle_id", bundleIds);
    const rows = (bItems ?? []) as Array<{
      bundle_id: string;
      product_id: string;
      quantity: number;
    }>;
    const childIds = Array.from(new Set(rows.map((x) => x.product_id)));
    const childWeightMap = new Map<string, number | null>();
    if (childIds.length > 0) {
      const { data: childProds } = await sb
        .from("products")
        .select("id, weight_grams")
        .in("id", childIds);
      for (const p of (childProds ?? []) as Array<{ id: string; weight_grams: number | null }>) {
        childWeightMap.set(p.id, p.weight_grams);
      }
    }
    for (const it of rows) {
      const arr = bundleChildren.get(it.bundle_id) ?? [];
      arr.push({
        product_id: it.product_id,
        quantity: it.quantity,
        weight_grams: childWeightMap.get(it.product_id) ?? null,
      });
      bundleChildren.set(it.bundle_id, arr);
    }
  }

  // ── Build subtotal + per-line shipping inputs ───────────────────────
  let subtotal = 0;
  const shippingLines: ShippingLineWeight[] = [];

  for (const item of items) {
    if (item.product_id) {
      const product = productMap.get(item.product_id);
      if (!product) {
        res.status(400).json({ error: "product_not_found", product_id: item.product_id });
        return;
      }

      let unitPrice: number | null;
      let weightPerUnit: number | null;

      if (item.variant_id) {
        const variant = variantMap.get(item.variant_id);
        if (!variant) {
          res.status(400).json({ error: "variant_not_found", variant_id: item.variant_id });
          return;
        }
        unitPrice = variant.selling_price;
        weightPerUnit = variant.weight_grams ?? product.weight_grams ?? null;
      } else {
        unitPrice = product.selling_price;
        weightPerUnit = product.weight_grams ?? null;
      }

      if (unitPrice == null || unitPrice <= 0) {
        res.status(400).json({ error: "no_price", product_id: item.product_id });
        return;
      }
      subtotal += unitPrice * item.quantity;
      shippingLines.push({
        product_id: item.product_id,
        variant_id: item.variant_id ?? null,
        quantity: item.quantity,
        weight_grams_per_unit: weightPerUnit,
      });
    } else if (item.bundle_id) {
      const bundle = bundleMap.get(item.bundle_id);
      if (!bundle || bundle.bundle_price == null || bundle.bundle_price <= 0) {
        res.status(400).json({ error: "bundle_not_priced", bundle_id: item.bundle_id });
        return;
      }
      subtotal += bundle.bundle_price * item.quantity;
      // Expand each bundle child into its own shipping line so the
      // shipping module's null-weight fallback applies per child — this
      // matches the line expansion in razorpay.ts and keeps the quote
      // identical to what the customer is charged.
      const children = bundleChildren.get(item.bundle_id) ?? [];
      for (const child of children) {
        shippingLines.push({
          product_id: child.product_id,
          variant_id: null,
          quantity: child.quantity * item.quantity,
          weight_grams_per_unit: child.weight_grams,
        });
      }
    }
  }

  subtotal = Math.round(subtotal * 100) / 100;

  try {
    const quote = await computeShippingQuote({ subtotal, lines: shippingLines });
    res.json({
      subtotal_inr: quote.subtotal,
      shipping_inr: quote.shipping_amount,
      total_inr: Math.round((quote.subtotal + quote.shipping_amount) * 100) / 100,
      weight_grams: quote.weight_grams,
      free_shipping_threshold_inr: quote.free_shipping_threshold,
      qualifies_for_free_shipping: quote.qualifies_for_free,
      amount_to_free_shipping_inr: quote.amount_to_free_shipping,
      applied_slab: quote.applied_slab,
      default_weight_used_grams: quote.default_weight_used_grams,
      // Heavy-cart flag: when true the website hides the Pay button and
      // shows the "Request Shipping Quote" path instead.
      requires_shipping_quote: quote.requires_shipping_quote,
      heavy_item_threshold_grams: quote.heavy_item_threshold_grams,
    });
  } catch (err) {
    req.log.error({ err }, "Shipping quote failed");
    res.status(500).json({
      error: "shipping_quote_failed",
      message: err instanceof Error ? err.message : "Could not compute shipping.",
    });
  }
});

export default router;
