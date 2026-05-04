import { getSupabaseAdmin } from "./supabase-admin";
import { logger } from "./logger";

export interface ShippingLineWeight {
  product_id: string;
  variant_id: string | null;
  quantity: number;
  weight_grams_per_unit: number | null;
}

export interface ShippingQuote {
  weight_grams: number;
  subtotal: number;
  shipping_amount: number;
  free_shipping_threshold: number;
  qualifies_for_free: boolean;
  amount_to_free_shipping: number;
  applied_slab: {
    label: string;
    min_weight_grams: number;
    max_weight_grams: number;
    rate_inr: number;
  } | null;
  default_weight_used_grams: number;
  // Set when the cart's total weight exceeds settings.heavy_item_threshold_grams.
  // The website should hide the Pay button and instead route the customer
  // through the manual "we'll contact you with shipping cost" flow.
  // shipping_amount is forced to 0 in this case — the operator quotes it
  // out-of-band and updates the order later.
  requires_shipping_quote: boolean;
  heavy_item_threshold_grams: number | null;
}

interface ShippingRateRow {
  label: string;
  min_weight_grams: number;
  max_weight_grams: number;
  rate_inr: number;
  is_active: boolean;
  sort_order: number;
}

async function readNumberSetting(key: string, fallback: number): Promise<number> {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("settings")
    .select("value")
    .eq("key", key)
    .maybeSingle();
  if (error) {
    logger.warn({ err: error, key }, "Could not read setting");
    return fallback;
  }
  const raw = (data as { value?: string } | null)?.value;
  if (raw == null) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

/**
 * Read an optional positive integer setting. Returns null when the key
 * is missing, blank, zero, or otherwise unparseable. Used for the heavy-
 * item threshold where "missing" means "no threshold" — not "fall back
 * to a default that would accidentally classify everything as heavy".
 */
async function readOptionalPositiveIntSetting(key: string): Promise<number | null> {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("settings")
    .select("value")
    .eq("key", key)
    .maybeSingle();
  if (error) {
    logger.warn({ err: error, key }, "Could not read setting");
    return null;
  }
  const raw = (data as { value?: string } | null)?.value;
  if (raw == null || raw.trim() === "") return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n);
}

/**
 * Compute the shipping fee for a cart.
 *
 * Inputs are the *already-priced* lines from priceCartLines() — bundles
 * have been expanded to their child products, variants carry their
 * variant_id, and weight_grams_per_unit is whatever the line owner set
 * (variant override → product weight → null).
 *
 * Rules:
 *  - Total weight = sum(weight_grams_per_unit × quantity). Lines with
 *    null weight contribute the default_weight_grams_fallback from
 *    settings, so a forgotten weight never crashes a checkout — the
 *    customer just pays a sane fallback.
 *  - If the subtotal is at or above settings.free_shipping_threshold_inr,
 *    shipping is ₹0 regardless of weight.
 *  - Otherwise the cheapest active slab whose [min,max] contains the
 *    weight is used. If no slab matches (e.g. 60kg), the largest active
 *    slab's rate is applied as a fallback so checkout still completes.
 */
export async function computeShippingQuote(opts: {
  subtotal: number;
  lines: ShippingLineWeight[];
}): Promise<ShippingQuote> {
  const sb = getSupabaseAdmin();

  const [freeThreshold, defaultWeight, heavyThreshold] = await Promise.all([
    readNumberSetting("free_shipping_threshold_inr", 2000),
    readNumberSetting("default_weight_grams_fallback", 500),
    readOptionalPositiveIntSetting("heavy_item_threshold_grams"),
  ]);

  let totalWeight = 0;
  for (const line of opts.lines) {
    const w = line.weight_grams_per_unit ?? defaultWeight;
    totalWeight += Math.max(0, w) * Math.max(0, line.quantity);
  }
  totalWeight = Math.round(totalWeight);

  // Heavy-item shortcut. When the parcel exceeds what we can safely
  // courier at flat rates, we skip both the free-shipping check and the
  // slab lookup and flag the cart so the website routes the customer
  // through the manual quote flow. shipping_amount is 0 here because
  // the operator will set the real amount once they have a courier
  // quote — the order is persisted with courier_charges = 0 and
  // requires_shipping_quote = true.
  if (heavyThreshold != null && totalWeight > heavyThreshold) {
    return {
      weight_grams: totalWeight,
      subtotal: opts.subtotal,
      shipping_amount: 0,
      free_shipping_threshold: freeThreshold,
      qualifies_for_free: false,
      amount_to_free_shipping: Math.max(0, freeThreshold - opts.subtotal),
      applied_slab: null,
      default_weight_used_grams: defaultWeight,
      requires_shipping_quote: true,
      heavy_item_threshold_grams: heavyThreshold,
    };
  }

  // Free-shipping shortcut. We still report the weight so the UI can
  // show how heavy the parcel is.
  if (opts.subtotal >= freeThreshold) {
    return {
      weight_grams: totalWeight,
      subtotal: opts.subtotal,
      shipping_amount: 0,
      free_shipping_threshold: freeThreshold,
      qualifies_for_free: true,
      amount_to_free_shipping: 0,
      applied_slab: null,
      default_weight_used_grams: defaultWeight,
      requires_shipping_quote: false,
      heavy_item_threshold_grams: heavyThreshold,
    };
  }

  const { data: rates, error } = await sb
    .from("shipping_rates")
    .select("label, min_weight_grams, max_weight_grams, rate_inr, is_active, sort_order")
    .eq("is_active", true)
    .order("min_weight_grams", { ascending: true });

  if (error) {
    logger.error({ err: error }, "Could not load shipping_rates");
    throw new Error("Shipping rates are not configured. Please contact support.");
  }

  const activeRates = (rates ?? []) as ShippingRateRow[];
  if (activeRates.length === 0) {
    throw new Error("No active shipping rates configured.");
  }

  let slab =
    activeRates.find(
      (r) => totalWeight >= r.min_weight_grams && totalWeight <= r.max_weight_grams,
    ) ?? null;

  // Heavier than every slab → use the heaviest slab as a safe fallback
  // rather than failing the checkout. Operators can add a higher slab
  // later if this happens often.
  if (!slab) {
    slab = activeRates[activeRates.length - 1];
    logger.warn(
      { totalWeight, max: slab?.max_weight_grams },
      "Cart weight exceeds all shipping slabs — using heaviest slab",
    );
  }

  const shippingAmount = Math.round(Number(slab.rate_inr) * 100) / 100;

  return {
    weight_grams: totalWeight,
    subtotal: opts.subtotal,
    shipping_amount: shippingAmount,
    free_shipping_threshold: freeThreshold,
    qualifies_for_free: false,
    amount_to_free_shipping: Math.max(0, freeThreshold - opts.subtotal),
    applied_slab: {
      label: slab.label,
      min_weight_grams: slab.min_weight_grams,
      max_weight_grams: slab.max_weight_grams,
      rate_inr: shippingAmount,
    },
    default_weight_used_grams: defaultWeight,
    requires_shipping_quote: false,
    heavy_item_threshold_grams: heavyThreshold,
  };
}
