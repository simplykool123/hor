import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import { createHash } from "node:crypto";
import { z } from "zod";
import {
  getRazorpayClient,
  getRazorpayKeyId,
  isRazorpayConfigured,
  verifyPaymentSignature,
} from "../lib/razorpay";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "../lib/supabase-admin";
import { logger } from "../lib/logger";
import { computeShippingQuote, type ShippingLineWeight } from "../lib/shipping";

const router: IRouter = Router();

type CustomerRow = {
  id: string;
  category: string | null;
  name: string | null;
  email: string | null;
};

interface AuthenticatedReq extends Request {
  authUser: { id: string; email: string };
  authCustomer: CustomerRow;
}

async function requireSupabaseAuth(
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
  const token = match[1]!.trim();

  const sb = getSupabaseAdmin();
  const { data: userResult, error: userErr } = await sb.auth.getUser(token);
  if (userErr || !userResult?.user) {
    req.log.warn({ err: userErr }, "Invalid Supabase token on checkout");
    res.status(401).json({ error: "invalid_token" });
    return;
  }

  // OTP-signup users have a synthetic email and a phone in user_metadata.
  // Email-signup users have a real email and (usually) a phone in metadata.
  // We look up customers by phone first when available, then fall back to
  // email — that way OTP users link to any pre-existing customer with the
  // same phone instead of producing a duplicate.
  const meta = userResult.user.user_metadata ?? {};
  const phoneMeta = typeof meta["phone"] === "string" ? (meta["phone"] as string).trim() : "";
  const email = userResult.user.email?.trim().toLowerCase() ?? "";

  if (!email && !phoneMeta) {
    res.status(401).json({ error: "invalid_token" });
    return;
  }

  let customer: CustomerRow | null = null;

  if (phoneMeta) {
    const { data: byPhone } = await sb
      .from("customers")
      .select("id, category, name, email")
      .eq("phone", phoneMeta)
      .limit(1)
      .maybeSingle();
    customer = (byPhone as CustomerRow | null) ?? null;
  }

  if (!customer && email) {
    const { data: byEmail } = await sb
      .from("customers")
      .select("id, category, name, email")
      .ilike("email", email)
      .limit(1)
      .maybeSingle();
    customer = (byEmail as CustomerRow | null) ?? null;
  }

  if (!customer?.id) {
    const { data: created, error: createErr } = await sb
      .from("customers")
      .insert({
        name: meta["name"] ?? (email ? email.split("@")[0] : phoneMeta || "Customer"),
        email: email || null,
        phone: phoneMeta || null,
        category: "B2C",
      })
      .select("id, category, name, email")
      .single();
    if (createErr || !created) {
      req.log.error({ err: createErr }, "Failed to auto-create customer for authed user");
      res.status(500).json({ error: "customer_resolve_failed" });
      return;
    }
    customer = created as CustomerRow;
  }

  (req as AuthenticatedReq).authUser = { id: userResult.user.id, email: email || customer.email || "" };
  (req as AuthenticatedReq).authCustomer = customer;
  next();
}

// Cart line — `product_id` XOR `bundle_id`. Optional `variant_id` may
// accompany a `product_id` line for size/option-bearing products.
const CartItemSchema = z
  .object({
    product_id: z.string().uuid().optional(),
    variant_id: z.string().uuid().optional(),
    bundle_id: z.string().uuid().optional(),
    quantity: z.number().int().positive(),
  })
  .refine(
    (v) => (v.product_id != null) !== (v.bundle_id != null),
    { message: "Each cart item must have exactly one of product_id or bundle_id" },
  )
  .refine(
    (v) => v.variant_id == null || v.product_id != null,
    { message: "variant_id requires product_id" },
  );

type RawCartItem = z.infer<typeof CartItemSchema>;

const CustomerSchema = z.object({
  name: z.string().min(1).optional(),
  phone: z.string().min(4),
  address: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  pincode: z.string().nullable().optional(),
});

// Mirrors the ERP sales-orders ship_to_* columns. When the buyer ticks
// "Ship to a different address" on checkout, these override the
// customer_* fields for fulfilment. Admin sees both on the order.
const ShipToSchema = z.object({
  name: z.string().trim().min(1),
  phone: z.string().trim().min(4),
  address: z.string().trim().min(1),
  city: z.string().trim().min(1),
  state: z.string().trim().min(1),
  pincode: z.string().trim().min(1),
});

interface PricedItem {
  product_id: string;
  product_name: string;
  unit: string | null;
  quantity: number;
  unit_price: number;
  total_price: number;
  // Stamped on lines that came from a bundle. Null for plain product lines.
  bundle_id: string | null;
  bundle_name: string | null;
  // Stamped on lines that picked a specific size/variant. Null otherwise.
  variant_id: string | null;
  // Per-unit shipping weight in grams. Variant override → product weight.
  // Null when neither is set; the shipping module substitutes the
  // settings.default_weight_grams_fallback at quote time.
  weight_grams_per_unit: number | null;
}

async function isShoppingModeOn(): Promise<boolean> {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("settings")
    .select("value")
    .eq("key", "shopping_mode")
    .maybeSingle();

  if (error) {
    logger.warn({ err: error }, "Could not read settings.shopping_mode");
    return false;
  }
  return (data as { value?: string } | null)?.value === "on";
}

type ProductRow = {
  id: string;
  name: string;
  unit: string | null;
  selling_price: number | null;
  is_active: boolean;
  weight_grams: number | null;
};

type BundleRow = {
  id: string;
  name: string;
  bundle_price: number | null;
  is_active: boolean;
  show_on_website: boolean;
  valid_from: string | null;
  valid_to: string | null;
};

type BundleItemRow = {
  bundle_id: string;
  product_id: string;
  quantity: number;
  product_name?: string | null;
};

type VariantRow = {
  id: string;
  product_id: string;
  name: string | null;
  selling_price: number | null;
  is_active: boolean;
  weight_grams: number | null;
};

async function priceCartLines(
  rawItems: RawCartItem[],
  customerId: string | null,
): Promise<{ priced: PricedItem[]; bundleNames: string[] }> {
  const sb = getSupabaseAdmin();

  const productIds = rawItems
    .filter((i) => i.product_id)
    .map((i) => i.product_id!) as string[];
  const bundleIds = rawItems
    .filter((i) => i.bundle_id)
    .map((i) => i.bundle_id!) as string[];
  const variantIds = rawItems
    .filter((i) => i.variant_id)
    .map((i) => i.variant_id!) as string[];

  // ── Load variants referenced directly ────────────────────────────────
  const variantMap = new Map<string, VariantRow>();
  if (variantIds.length > 0) {
    const { data: variants, error: vErr } = await sb
      .from("product_variants")
      .select("id, product_id, name, selling_price, is_active, weight_grams")
      .in("id", variantIds);
    if (vErr) throw new Error(`Could not load variants: ${vErr.message}`);
    for (const v of (variants ?? []) as VariantRow[]) variantMap.set(v.id, v);
  }

  // ── Load products referenced directly ────────────────────────────────
  const productMap = new Map<string, ProductRow>();
  if (productIds.length > 0) {
    const { data: products, error: prodErr } = await sb
      .from("products")
      .select("id, name, unit, selling_price, is_active, weight_grams")
      .in("id", productIds);
    if (prodErr) throw new Error(`Could not load products: ${prodErr.message}`);
    for (const p of (products ?? []) as ProductRow[]) productMap.set(p.id, p);
  }

  // ── Load bundles + their items ───────────────────────────────────────
  const bundleMap = new Map<string, BundleRow>();
  const bundleItemsByBundle = new Map<string, BundleItemRow[]>();
  const bundleNames: string[] = [];

  if (bundleIds.length > 0) {
    const { data: bundles, error: bErr } = await sb
      .from("product_bundles")
      .select("id, name, bundle_price, is_active, show_on_website, valid_from, valid_to")
      .in("id", bundleIds);
    if (bErr) throw new Error(`Could not load bundles: ${bErr.message}`);
    const now = new Date();
    for (const b of (bundles ?? []) as BundleRow[]) {
      if (!b.is_active || !b.show_on_website) {
        throw new Error(`Bundle is not available: ${b.name}`);
      }
      if (b.valid_from && new Date(b.valid_from) > now) {
        throw new Error(`Bundle is not yet active: ${b.name}`);
      }
      if (b.valid_to && new Date(b.valid_to) < now) {
        throw new Error(`Bundle has expired: ${b.name}`);
      }
      if (!b.bundle_price || b.bundle_price <= 0) {
        throw new Error(`Bundle has no price: ${b.name}`);
      }
      bundleMap.set(b.id, b);
      bundleNames.push(b.name);
    }
    // Verify every requested bundle was found.
    for (const id of bundleIds) {
      if (!bundleMap.has(id)) throw new Error(`Bundle not found: ${id}`);
    }

    const { data: bItems, error: biErr } = await sb
      .from("product_bundle_items")
      .select("bundle_id, product_id, quantity")
      .in("bundle_id", bundleIds);
    if (biErr) throw new Error(`Could not load bundle items: ${biErr.message}`);
    for (const it of (bItems ?? []) as BundleItemRow[]) {
      if (!bundleItemsByBundle.has(it.bundle_id)) bundleItemsByBundle.set(it.bundle_id, []);
      bundleItemsByBundle.get(it.bundle_id)!.push(it);
    }

    // Hydrate product names + units for all bundle items in one query.
    const bundleProductIds = Array.from(
      new Set(([] as BundleItemRow[]).concat(...bundleItemsByBundle.values()).map((b) => b.product_id)),
    );
    if (bundleProductIds.length > 0) {
      const { data: bp, error: bpErr } = await sb
        .from("products")
        .select("id, name, unit, selling_price, is_active, weight_grams")
        .in("id", bundleProductIds);
      if (bpErr) throw new Error(`Could not load bundle products: ${bpErr.message}`);
      for (const p of (bp ?? []) as ProductRow[]) productMap.set(p.id, p);
    }
  }

  // ── B2B rate cards (only for plain product lines) ────────────────────
  const rateMap = new Map<string, number>();
  if (customerId && productIds.length > 0) {
    const { data: rates } = await sb
      .from("customer_rate_cards")
      .select("product_id, rate")
      .eq("customer_id", customerId)
      .in("product_id", productIds);
    for (const r of (rates ?? []) as Array<{ product_id: string; rate: number | null }>) {
      if (typeof r.rate === "number" && r.rate > 0) rateMap.set(r.product_id, r.rate);
    }
  }

  const priced: PricedItem[] = [];

  for (const item of rawItems) {
    if (item.product_id) {
      const product = productMap.get(item.product_id);
      if (!product) throw new Error(`Product not found: ${item.product_id}`);
      if (!product.is_active) throw new Error(`Product not available: ${product.name}`);

      // Variant path — variant.selling_price is authoritative; B2B rate
      // cards (which key on product_id, not variant_id) are bypassed for
      // variant lines so a 6" rate can't accidentally apply to a 12".
      if (item.variant_id) {
        const variant = variantMap.get(item.variant_id);
        if (!variant) throw new Error(`Size/variant not found: ${item.variant_id}`);
        if (!variant.is_active) {
          throw new Error(`Size not available: ${product.name}${variant.name ? ` — ${variant.name.trim()}` : ""}`);
        }
        if (variant.product_id !== item.product_id) {
          throw new Error(`Size does not belong to product: ${product.name}`);
        }
        const vPrice = variant.selling_price;
        if (vPrice == null || vPrice <= 0) {
          throw new Error(`Size has no price set: ${product.name}${variant.name ? ` — ${variant.name.trim()}` : ""}`);
        }
        const variantLabel = variant.name ? variant.name.trim() : null;
        priced.push({
          product_id: item.product_id,
          product_name: variantLabel ? `${product.name} — ${variantLabel}` : product.name,
          unit: product.unit,
          quantity: item.quantity,
          unit_price: vPrice,
          total_price: vPrice * item.quantity,
          bundle_id: null,
          bundle_name: null,
          variant_id: variant.id,
          // Variant weight wins; falls back to the parent product weight.
          weight_grams_per_unit: variant.weight_grams ?? product.weight_grams ?? null,
        });
        continue;
      }

      const rate =
        rateMap.get(item.product_id) ??
        (typeof product.selling_price === "number" ? product.selling_price : null);
      if (rate === null || rate <= 0) {
        throw new Error(`Product has no price set: ${product.name}`);
      }
      priced.push({
        product_id: item.product_id,
        product_name: product.name,
        unit: product.unit,
        quantity: item.quantity,
        unit_price: rate,
        total_price: rate * item.quantity,
        bundle_id: null,
        bundle_name: null,
        variant_id: null,
        weight_grams_per_unit: product.weight_grams ?? null,
      });
    } else if (item.bundle_id) {
      const bundle = bundleMap.get(item.bundle_id)!;
      const contents = bundleItemsByBundle.get(item.bundle_id) ?? [];
      if (contents.length === 0) {
        throw new Error(`Bundle has no items: ${bundle.name}`);
      }
      // Compute per-product unit price by allocating the bundle's price across
      // its items proportionally to each item's selling_price * qty. This is
      // ONLY for line-item accounting in sales_order_items — the customer
      // pays exactly bundle.bundle_price × quantity.
      let weightedSum = 0;
      const lineWeights: number[] = [];
      for (const c of contents) {
        const cp = productMap.get(c.product_id);
        if (!cp) throw new Error(`Bundle item product not found: ${c.product_id}`);
        if (!cp.is_active) throw new Error(`Bundle item not available: ${cp.name}`);
        const w = (cp.selling_price ?? 0) * c.quantity;
        lineWeights.push(w);
        weightedSum += w;
      }
      const fallbackEqualWeight = weightedSum <= 0;
      const totalForOneBundle = bundle.bundle_price!;
      // Distribute, rounding to 2dp; capture residual on the last line.
      const allocPerLine: number[] = [];
      let allocated = 0;
      for (let i = 0; i < contents.length; i++) {
        const w = fallbackEqualWeight ? 1 : lineWeights[i];
        const totalW = fallbackEqualWeight ? contents.length : weightedSum;
        let line: number;
        if (i === contents.length - 1) {
          line = Math.round((totalForOneBundle - allocated) * 100) / 100;
        } else {
          line = Math.round(((totalForOneBundle * w) / totalW) * 100) / 100;
          allocated += line;
        }
        allocPerLine.push(line);
      }

      for (let i = 0; i < contents.length; i++) {
        const c = contents[i];
        const cp = productMap.get(c.product_id)!;
        const perBundleLineTotal = allocPerLine[i];
        const totalQty = c.quantity * item.quantity;
        const lineTotal = Math.round(perBundleLineTotal * item.quantity * 100) / 100;
        const unitPrice = totalQty > 0 ? Math.round((lineTotal / totalQty) * 100) / 100 : 0;
        priced.push({
          product_id: c.product_id,
          product_name: cp.name,
          unit: cp.unit,
          quantity: totalQty,
          unit_price: unitPrice,
          total_price: lineTotal,
          bundle_id: bundle.id,
          bundle_name: bundle.name,
          variant_id: null,
          weight_grams_per_unit: cp.weight_grams ?? null,
        });
      }
    }
  }

  return { priced, bundleNames };
}

/**
 * Map already-priced cart lines to the shape the shipping module expects.
 * Bundles are already expanded into their child product lines by
 * priceCartLines, so the same total quantity flows through.
 */
function shippingLinesFor(priced: PricedItem[]): ShippingLineWeight[] {
  return priced.map((p) => ({
    product_id: p.product_id,
    variant_id: p.variant_id,
    quantity: p.quantity,
    weight_grams_per_unit: p.weight_grams_per_unit,
  }));
}

function totalOf(priced: PricedItem[]): number {
  return Math.round(priced.reduce((sum, it) => sum + it.total_price, 0) * 100) / 100;
}

const CreateOrderSchema = z.object({
  items: z.array(CartItemSchema).min(1).max(50),
});

router.post("/razorpay/order", requireSupabaseAuth, async (req, res) => {
  const authedReq = req as AuthenticatedReq;

  if (!isRazorpayConfigured()) {
    res.status(503).json({
      error: "razorpay_not_configured",
      message:
        "Razorpay is not configured on the server. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.",
    });
    return;
  }

  const parsed = CreateOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "invalid_request", details: parsed.error.flatten() });
    return;
  }

  try {
    if (!(await isShoppingModeOn())) {
      res.status(403).json({
        error: "shopping_mode_off",
        message: "Direct checkout is currently disabled. Please send an inquiry instead.",
      });
      return;
    }
  } catch (err) {
    req.log.error({ err }, "shopping mode check failed");
    res.status(500).json({ error: "shopping_mode_check_failed" });
    return;
  }

  let priced: PricedItem[];
  try {
    ({ priced } = await priceCartLines(parsed.data.items, authedReq.authCustomer.id));
  } catch (err) {
    res.status(400).json({
      error: "pricing_failed",
      message: err instanceof Error ? err.message : "Could not price cart.",
    });
    return;
  }

  const subtotalInr = totalOf(priced);
  if (subtotalInr <= 0) {
    res.status(400).json({ error: "empty_amount" });
    return;
  }

  // Compute shipping authoritatively on the server. The amount the
  // customer pays at the Razorpay modal is subtotal + shipping.
  let shippingQuote;
  try {
    shippingQuote = await computeShippingQuote({
      subtotal: subtotalInr,
      lines: shippingLinesFor(priced),
    });
  } catch (err) {
    req.log.error({ err }, "Shipping quote failed");
    res.status(500).json({
      error: "shipping_quote_failed",
      message: err instanceof Error ? err.message : "Could not compute shipping.",
    });
    return;
  }

  // Heavy-cart guard. The quote module returns shipping_amount=0 with
  // requires_shipping_quote=true when the parcel is too heavy to ship at
  // a flat slab rate. Letting that through Razorpay would charge the
  // customer the subtotal only and silently skip the manual courier
  // quote — server-side enforcement (don't trust the client to branch).
  if (shippingQuote.requires_shipping_quote) {
    res.status(400).json({
      error: "heavy_requires_quote",
      message:
        "This cart exceeds the standard parcel size. Please use the Request Shipping Quote flow instead.",
      weight_grams: shippingQuote.weight_grams,
      heavy_item_threshold_grams: shippingQuote.heavy_item_threshold_grams,
    });
    return;
  }

  const totalInr = Math.round((subtotalInr + shippingQuote.shipping_amount) * 100) / 100;
  const amountPaise = Math.round(totalInr * 100);

  try {
    const rzp = getRazorpayClient();
    const receipt = `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

    const order = await rzp.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt,
      notes: {
        source: "heer_website",
        item_count: String(priced.length),
        weight_grams: String(shippingQuote.weight_grams),
        shipping_inr: String(shippingQuote.shipping_amount),
      },
    });

    res.json({
      razorpay_order_id: order.id,
      razorpay_key_id: getRazorpayKeyId(),
      amount_paise: amountPaise,
      amount_inr: totalInr,
      subtotal_inr: subtotalInr,
      shipping_inr: shippingQuote.shipping_amount,
      shipping_weight_grams: shippingQuote.weight_grams,
      free_shipping_threshold_inr: shippingQuote.free_shipping_threshold,
      qualifies_for_free_shipping: shippingQuote.qualifies_for_free,
      currency: "INR",
      receipt,
      items: priced,
    });
  } catch (err) {
    req.log.error({ err }, "Razorpay order creation failed");
    res.status(502).json({ error: "razorpay_order_failed", message: String((err as Error)?.message ?? err) });
  }
});

const VerifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
  customer: CustomerSchema,
  ship_to: ShipToSchema.nullable().optional(),
  items: z.array(CartItemSchema).min(1).max(50),
});

router.post("/razorpay/verify", requireSupabaseAuth, async (req, res) => {
  const authedReq = req as AuthenticatedReq;

  if (!isRazorpayConfigured()) {
    res.status(503).json({ error: "razorpay_not_configured" });
    return;
  }

  const parsed = VerifyPaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "invalid_request", details: parsed.error.flatten() });
    return;
  }

  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    customer,
    ship_to,
    items,
  } = parsed.data;

  if (
    !verifyPaymentSignature({
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    })
  ) {
    req.log.warn({ razorpay_order_id }, "Invalid Razorpay signature");
    res.status(400).json({ error: "invalid_signature" });
    return;
  }

  const sb = getSupabaseAdmin();

  const { data: existing } = await sb
    .from("sales_orders")
    .select("id, so_number, notes")
    .ilike("notes", `%${razorpay_payment_id}%`)
    .limit(1)
    .maybeSingle();

  if (existing && (existing as { id?: string }).id) {
    const ex = existing as { id: string; so_number: string };
    req.log.info(
      { razorpay_payment_id, salesOrderId: ex.id },
      "Idempotent re-verify hit — order already saved",
    );
    res.json({
      success: true,
      sales_order_id: ex.id,
      so_number: ex.so_number,
      razorpay_payment_id,
      idempotent: true,
    });
    return;
  }

  let priced: PricedItem[];
  let bundleNames: string[];
  try {
    ({ priced, bundleNames } = await priceCartLines(items, authedReq.authCustomer.id));
  } catch (err) {
    req.log.error(
      { err, razorpay_payment_id },
      "Pricing failed AFTER successful payment — manual reconciliation required",
    );
    res.status(500).json({
      error: "pricing_failed",
      message: err instanceof Error ? err.message : "Could not price cart.",
      razorpay_payment_id,
    });
    return;
  }
  const subtotal = totalOf(priced);

  // Recompute shipping on verify so a tampered payment can't sneak past
  // by paying the subtotal alone — the expected total = subtotal + shipping.
  let verifyShipping;
  try {
    verifyShipping = await computeShippingQuote({
      subtotal,
      lines: shippingLinesFor(priced),
    });
  } catch (err) {
    req.log.error({ err, razorpay_payment_id }, "Shipping recompute failed on verify");
    res.status(500).json({
      error: "shipping_quote_failed",
      message: err instanceof Error ? err.message : "Could not compute shipping.",
      razorpay_payment_id,
    });
    return;
  }
  // Same heavy-cart guard as /razorpay/order. If the recompute now
  // classifies the cart as heavy (e.g. the threshold setting changed
  // between order-creation and verify), refuse so we don't silently
  // ship a heavy parcel for the subtotal-only price the customer paid.
  if (verifyShipping.requires_shipping_quote) {
    req.log.warn(
      { razorpay_payment_id, weight: verifyShipping.weight_grams },
      "Heavy cart reached /razorpay/verify — refusing to record as paid order",
    );
    res.status(400).json({
      error: "heavy_requires_quote",
      message:
        "This cart now exceeds the standard parcel size. Please contact support — your payment will be refunded if it was captured.",
      razorpay_payment_id,
    });
    return;
  }

  const shippingAmount = verifyShipping.shipping_amount;
  const shippingWeight = verifyShipping.weight_grams;
  const expectedTotal = Math.round((subtotal + shippingAmount) * 100) / 100;
  const expectedPaise = Math.round(expectedTotal * 100);

  try {
    const rzp = getRazorpayClient();
    const payment = (await rzp.payments.fetch(razorpay_payment_id)) as {
      order_id?: string;
      amount?: number;
      currency?: string;
      status?: string;
    };

    if (!payment || payment.order_id !== razorpay_order_id) {
      req.log.warn(
        { razorpay_payment_id, razorpay_order_id, fetched_order_id: payment?.order_id },
        "Payment order_id does not match",
      );
      res.status(400).json({ error: "payment_order_mismatch" });
      return;
    }
    if (payment.currency !== "INR") {
      res.status(400).json({ error: "payment_currency_mismatch", currency: payment.currency });
      return;
    }
    if (payment.status !== "captured") {
      req.log.warn({ razorpay_payment_id, status: payment.status }, "Payment not captured");
      res.status(400).json({ error: "payment_not_captured", status: payment.status });
      return;
    }
    // Allow ±1 paise rounding drift from bundle allocation.
    if (typeof payment.amount !== "number" || Math.abs(payment.amount - expectedPaise) > 1) {
      req.log.warn(
        { razorpay_payment_id, paid_paise: payment.amount, expected_paise: expectedPaise },
        "Paid amount does not match recomputed cart total — possible tampering",
      );
      res.status(400).json({
        error: "amount_mismatch",
        paid_paise: payment.amount,
        expected_paise: expectedPaise,
      });
      return;
    }
  } catch (err) {
    req.log.error({ err, razorpay_payment_id }, "Razorpay payment fetch failed");
    res.status(502).json({
      error: "razorpay_fetch_failed",
      message: String((err as Error)?.message ?? err),
    });
    return;
  }

  const customerId = authedReq.authCustomer.id;
  const customerName =
    customer.name?.trim() || authedReq.authCustomer.name || authedReq.authUser.email;
  const customerEmail = authedReq.authUser.email;

  const today = new Date();
  const yyyymmdd = `${today.getUTCFullYear()}${String(today.getUTCMonth() + 1).padStart(2, "0")}${String(today.getUTCDate()).padStart(2, "0")}`;
  const random = Math.random().toString(36).slice(2, 8).toUpperCase();
  const soNumber = `WEB-${yyyymmdd}-${random}`;

  const noteLines = [
    `Razorpay Order: ${razorpay_order_id}`,
    `Razorpay Payment: ${razorpay_payment_id}`,
    `Source: heer_website`,
    `Customer Email: ${customerEmail}`,
  ];
  if (bundleNames.length > 0) {
    noteLines.push(`Bundles: ${bundleNames.join(", ")}`);
  }
  const notes = noteLines.join("\n");

  let { data: orderRow, error: orderErr } = await sb
    .from("sales_orders")
    .insert({
      so_number: soNumber,
      customer_id: customerId,
      customer_name: customerName,
      customer_phone: customer.phone,
      customer_address: customer.address ?? null,
      customer_city: customer.city ?? null,
      customer_state: customer.state ?? null,
      customer_pincode: customer.pincode ?? null,
      // Ship-to fields: only populated when buyer chose a different
      // delivery address on checkout. Stored alongside customer_* so the
      // ERP shows "Bill To" and "Ship To" exactly like a B2B order.
      ship_to_name: ship_to?.name ?? null,
      ship_to_phone: ship_to?.phone ?? null,
      ship_to_address1: ship_to?.address ?? null,
      ship_to_city: ship_to?.city ?? null,
      ship_to_state: ship_to?.state ?? null,
      ship_to_pin: ship_to?.pincode ?? null,
      so_date: today.toISOString().slice(0, 10),
      status: "confirmed",
      subtotal,
      tax_amount: 0,
      // Weight-based shipping computed at quote time and re-validated
      // here. courier_charges holds the INR fee; shipping_weight_grams
      // is the parcel weight stamp for fulfilment.
      courier_charges: shippingAmount,
      shipping_weight_grams: shippingWeight,
      discount_amount: 0,
      total_amount: expectedTotal,
      notes,
      is_b2b: false,
    } as Record<string, unknown>)
    .select("id, so_number")
    .single();

  // The shipping_weight_grams column is added by supabase/shipping.sql.
  // Until that migration runs the insert above fails — but the customer
  // has already been charged, so we MUST persist the order. Detect the
  // missing-column error (Postgres 42703) and retry without it. The
  // shipping fee still lands in courier_charges, just without the
  // weight stamp.
  if (orderErr && /column.*shipping_weight_grams.*does not exist|42703/i.test(orderErr.message)) {
    req.log.warn(
      { razorpay_payment_id },
      "sales_orders.shipping_weight_grams missing — retrying insert without weight stamp. Run supabase/shipping.sql.",
    );
    const retry = await sb
      .from("sales_orders")
      .insert({
        so_number: soNumber,
        customer_id: customerId,
        customer_name: customerName,
        customer_phone: customer.phone,
        customer_address: customer.address ?? null,
        customer_city: customer.city ?? null,
        customer_state: customer.state ?? null,
        customer_pincode: customer.pincode ?? null,
        ship_to_name: ship_to?.name ?? null,
        ship_to_phone: ship_to?.phone ?? null,
        ship_to_address1: ship_to?.address ?? null,
        ship_to_city: ship_to?.city ?? null,
        ship_to_state: ship_to?.state ?? null,
        ship_to_pin: ship_to?.pincode ?? null,
        so_date: today.toISOString().slice(0, 10),
        status: "confirmed",
        subtotal,
        tax_amount: 0,
        courier_charges: shippingAmount,
        discount_amount: 0,
        total_amount: expectedTotal,
        notes,
        is_b2b: false,
      })
      .select("id, so_number")
      .single();
    orderRow = retry.data;
    orderErr = retry.error;
  }

  if (orderErr || !orderRow) {
    req.log.error(
      { err: orderErr, razorpay_order_id, razorpay_payment_id },
      "sales_orders insert failed AFTER successful payment — manual reconciliation required",
    );
    res.status(500).json({
      error: "order_create_failed",
      message: "Payment captured but order record failed to save. Please contact support.",
      razorpay_payment_id,
    });
    return;
  }

  const salesOrderId = (orderRow as { id: string; so_number: string }).id;
  const finalSoNumber = (orderRow as { id: string; so_number: string }).so_number;

  const itemRows = priced.map((item) => ({
    sales_order_id: salesOrderId,
    product_id: item.product_id,
    product_name: item.product_name,
    unit: item.unit,
    quantity: item.quantity,
    unit_price: item.unit_price,
    total_price: item.total_price,
    bundle_id: item.bundle_id,
    variant_id: item.variant_id,
  }));

  const { error: itemsErr } = await sb.from("sales_order_items").insert(itemRows);

  if (itemsErr) {
    req.log.error(
      { err: itemsErr, salesOrderId },
      "sales_order_items insert failed AFTER order created — manual reconciliation required",
    );
  }

  logger.info(
    { salesOrderId, soNumber: finalSoNumber, razorpay_payment_id, total: subtotal, bundles: bundleNames.length },
    "Web order placed",
  );

  res.json({
    success: true,
    sales_order_id: salesOrderId,
    so_number: finalSoNumber,
    razorpay_payment_id,
  });
});

// ─────────────────────────────────────────────────────────────────────────
// Heavy-item shipping quote flow
// ─────────────────────────────────────────────────────────────────────────
//
// When the cart's parcel weight exceeds settings.heavy_item_threshold_grams,
// the website routes the customer through this endpoint INSTEAD of
// /razorpay/order + /razorpay/verify. No Razorpay charge happens — we just
// persist a sales_order with status='confirmed', courier_charges=0,
// requires_shipping_quote=true, shipping_quote_status='pending'. The ERP
// operator then quotes shipping out-of-band, updates courier_charges, and
// invoices the customer separately.
//
// The endpoint re-prices the cart and re-checks the heavy condition so a
// caller can't bypass payment by spoofing the heavy flag client-side.

const QuoteRequestSchema = z.object({
  customer: CustomerSchema,
  ship_to: ShipToSchema.nullable().optional(),
  items: z.array(CartItemSchema).min(1).max(50),
});

router.post("/checkout/quote-request", requireSupabaseAuth, async (req, res) => {
  const authedReq = req as AuthenticatedReq;

  const parsed = QuoteRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "invalid_request", details: parsed.error.flatten() });
    return;
  }

  try {
    if (!(await isShoppingModeOn())) {
      res.status(403).json({
        error: "shopping_mode_off",
        message: "Direct checkout is currently disabled. Please send an inquiry instead.",
      });
      return;
    }
  } catch (err) {
    req.log.error({ err }, "shopping mode check failed");
    res.status(500).json({ error: "shopping_mode_check_failed" });
    return;
  }

  const { customer, ship_to, items } = parsed.data;

  let priced: PricedItem[];
  let bundleNames: string[];
  try {
    ({ priced, bundleNames } = await priceCartLines(items, authedReq.authCustomer.id));
  } catch (err) {
    res.status(400).json({
      error: "pricing_failed",
      message: err instanceof Error ? err.message : "Could not price cart.",
    });
    return;
  }

  const subtotal = totalOf(priced);
  if (subtotal <= 0) {
    res.status(400).json({ error: "empty_amount" });
    return;
  }

  // Re-verify the cart actually qualifies as heavy. If not, refuse —
  // the customer should be using the regular Razorpay flow.
  let quote;
  try {
    quote = await computeShippingQuote({
      subtotal,
      lines: shippingLinesFor(priced),
    });
  } catch (err) {
    req.log.error({ err }, "Shipping quote failed on quote-request");
    res.status(500).json({
      error: "shipping_quote_failed",
      message: err instanceof Error ? err.message : "Could not compute shipping.",
    });
    return;
  }
  if (!quote.requires_shipping_quote) {
    res.status(400).json({
      error: "not_heavy",
      message:
        "This cart doesn't require a manual shipping quote. Please use the standard checkout instead.",
    });
    return;
  }

  const sb = getSupabaseAdmin();
  const customerId = authedReq.authCustomer.id;
  const customerName =
    customer.name?.trim() || authedReq.authCustomer.name || authedReq.authUser.email;
  const customerEmail = authedReq.authUser.email;

  // ── Idempotency ──────────────────────────────────────────────────
  // No payment provider gives us a natural dedupe key here (no
  // razorpay_payment_id), so we hash the customer + priced cart and
  // dedupe within a 10-minute window. A double-click or browser retry
  // returns the existing order instead of creating a second one.
  const fingerprintInput = JSON.stringify({
    c: customerId,
    items: priced
      .map((p) => [p.product_id, p.variant_id, p.bundle_id, p.quantity, p.unit_price])
      .sort(),
  });
  const fingerprint = createHash("sha256").update(fingerprintInput).digest("hex").slice(0, 16);

  const tenMinAgo = new Date(Date.now() - 10 * 60_000).toISOString();
  const { data: dup } = await sb
    .from("sales_orders")
    .select("id, so_number")
    .eq("customer_id", customerId)
    .gte("created_at", tenMinAgo)
    .ilike("notes", `%Quote-Fingerprint: ${fingerprint}%`)
    .limit(1)
    .maybeSingle();
  if (dup && (dup as { id?: string }).id) {
    const ex = dup as { id: string; so_number: string };
    req.log.info(
      { customerId, fingerprint, salesOrderId: ex.id },
      "Idempotent quote-request hit — returning existing order",
    );
    res.json({
      success: true,
      sales_order_id: ex.id,
      so_number: ex.so_number,
      weight_grams: quote.weight_grams,
      idempotent: true,
    });
    return;
  }

  const today = new Date();
  const yyyymmdd = `${today.getUTCFullYear()}${String(today.getUTCMonth() + 1).padStart(2, "0")}${String(today.getUTCDate()).padStart(2, "0")}`;
  const random = Math.random().toString(36).slice(2, 8).toUpperCase();
  const soNumber = `WEB-${yyyymmdd}-${random}`;

  const noteLines = [
    `Source: heer_website`,
    `Type: Heavy item — manual shipping quote pending`,
    `Parcel weight: ${quote.weight_grams} g (threshold: ${quote.heavy_item_threshold_grams} g)`,
    `Customer Email: ${customerEmail}`,
    `Quote-Fingerprint: ${fingerprint}`,
  ];
  if (bundleNames.length > 0) {
    noteLines.push(`Bundles: ${bundleNames.join(", ")}`);
  }
  const notes = noteLines.join("\n");

  // Build the insert payload incrementally so we can drop columns the ERP
  // schema may not have yet (same pattern as the verify route's
  // shipping_weight_grams retry). The new heavy-quote columns
  // (requires_shipping_quote, shipping_quote_status) plus
  // shipping_weight_grams are all optional from the website's POV — if the
  // ERP migration hasn't run yet we still want the order to land.
  const baseInsert: Record<string, unknown> = {
    so_number: soNumber,
    customer_id: customerId,
    customer_name: customerName,
    customer_phone: customer.phone,
    customer_address: customer.address ?? null,
    customer_city: customer.city ?? null,
    customer_state: customer.state ?? null,
    customer_pincode: customer.pincode ?? null,
    ship_to_name: ship_to?.name ?? null,
    ship_to_phone: ship_to?.phone ?? null,
    ship_to_address1: ship_to?.address ?? null,
    ship_to_city: ship_to?.city ?? null,
    ship_to_state: ship_to?.state ?? null,
    ship_to_pin: ship_to?.pincode ?? null,
    so_date: today.toISOString().slice(0, 10),
    status: "confirmed",
    subtotal,
    tax_amount: 0,
    courier_charges: 0,
    discount_amount: 0,
    total_amount: subtotal,
    notes,
    is_b2b: false,
  };

  const optionalCols: Record<string, unknown> = {
    shipping_weight_grams: quote.weight_grams,
    requires_shipping_quote: true,
    shipping_quote_status: "pending",
  };

  async function tryInsert(extra: Record<string, unknown>) {
    return await sb
      .from("sales_orders")
      .insert({ ...baseInsert, ...extra })
      .select("id, so_number")
      .single();
  }

  let { data: orderRow, error: orderErr } = await tryInsert(optionalCols);

  // Iteratively peel off any column the schema doesn't recognise
  // (Postgres 42703). Logs a warning so the operator knows to run the
  // ERP migration that adds the missing column.
  let attempt = optionalCols;
  while (orderErr && /column.*does not exist|42703/i.test(orderErr.message)) {
    const missing = Object.keys(attempt).find((k) =>
      new RegExp(`column[^"]*"?${k}"?.*does not exist`, "i").test(orderErr!.message),
    );
    if (!missing) break;
    req.log.warn(
      { missing, customerId },
      `sales_orders.${missing} missing — retrying insert without it. Run the ERP migration to add it.`,
    );
    const { [missing]: _drop, ...rest } = attempt;
    void _drop;
    attempt = rest;
    const retry = await tryInsert(attempt);
    orderRow = retry.data;
    orderErr = retry.error;
  }

  if (orderErr || !orderRow) {
    req.log.error(
      { err: orderErr, customerId },
      "sales_orders insert failed for heavy-item quote request",
    );
    res.status(500).json({
      error: "order_create_failed",
      message: "We couldn't save your quote request. Please try again or contact support.",
    });
    return;
  }

  const salesOrderId = (orderRow as { id: string; so_number: string }).id;
  const finalSoNumber = (orderRow as { id: string; so_number: string }).so_number;

  const itemRows = priced.map((item) => ({
    sales_order_id: salesOrderId,
    product_id: item.product_id,
    product_name: item.product_name,
    unit: item.unit,
    quantity: item.quantity,
    unit_price: item.unit_price,
    total_price: item.total_price,
    bundle_id: item.bundle_id,
    variant_id: item.variant_id,
  }));

  const { error: itemsErr } = await sb.from("sales_order_items").insert(itemRows);
  if (itemsErr) {
    req.log.error(
      { err: itemsErr, salesOrderId },
      "sales_order_items insert failed for heavy-item quote request",
    );
  }

  logger.info(
    { salesOrderId, soNumber: finalSoNumber, weightGrams: quote.weight_grams, subtotal },
    "Heavy-item shipping quote requested",
  );

  res.json({
    success: true,
    sales_order_id: salesOrderId,
    so_number: finalSoNumber,
    weight_grams: quote.weight_grams,
  });
});

export default router;
