/**
 * Canonical product taxonomy for House of Remedies by HEER.
 *
 * The Supabase `products` table has two columns:
 *   - `category`     → the MAIN category (e.g. "Crystals", "Pyramids")
 *   - `sub_category` → the sub-category (e.g. "Crystal Bracelets for Men & Women")
 *
 * Mirror of the PlusValue catalogue. This is the SOURCE OF TRUTH for the
 * navigation menu, filters, and breadcrumbs. Until the ERP team finishes
 * re-bucketing the existing 90 products, some mains will be empty — the UI
 * handles that gracefully with an empty state.
 */

export type CategoryNode = {
  /** Display label, used in navbar & breadcrumbs. */
  label: string;
  /** URL-safe slug for `/category/<slug>` style routes. */
  slug: string;
  /** Children — empty array for leaf nodes. */
  subs: { label: string; slug: string }[];
};

export const TAXONOMY: CategoryNode[] = [
  {
    label: "Crystals",
    slug: "crystals",
    subs: [
      { label: "Crystal Bracelets for Men & Women", slug: "crystal-bracelets" },
      { label: "Tumbled Stone / Pebbles", slug: "tumbled-stones" },
      { label: "Crystal Rings", slug: "crystal-rings" },
      { label: "Raw, Rough & Rocks", slug: "raw-rough-rocks" },
      { label: "Healing Necklace | Jaap Mala", slug: "healing-necklace-jaap-mala" },
      { label: "Healing Bags", slug: "healing-bags" },
      { label: "Pendants", slug: "pendants" },
      { label: "Zibu Symbols / Grabovoi Numbers", slug: "zibu-symbols-grabovoi" },
      { label: "Zodiac Crystal Bags", slug: "zodiac-crystal-bags" },
      { label: "Crystal Angels", slug: "crystal-angels" },
      { label: "Crystal Sphere (Balls)", slug: "crystal-sphere" },
      { label: "Crystal Grid", slug: "crystal-grid" },
      { label: "Crystal Pyramids", slug: "crystal-pyramids" },
      { label: "Wands", slug: "wands" },
      { label: "Personal Pocket Stone", slug: "personal-pocket-stone" },
    ],
  },
  {
    label: "Pyramids",
    slug: "pyramids",
    subs: [
      { label: "Copper Pyramid", slug: "copper-pyramid" },
      { label: "Brass Pyramid", slug: "brass-pyramid" },
      { label: "Lead Pyramid", slug: "lead-pyramid" },
      { label: "Zinc Pyramid", slug: "zinc-pyramid" },
      { label: "Wooden Pyramid", slug: "wooden-pyramid" },
      { label: "Jiten Pyramids", slug: "jiten-pyramids" },
      { label: "Personal Pyramids", slug: "personal-pyramids" },
    ],
  },
  {
    label: "Feng Shui",
    slug: "feng-shui",
    subs: [
      { label: "Feng Shui Products", slug: "feng-shui-products" },
      { label: "Feng Shui Crystals", slug: "feng-shui-crystals" },
      { label: "Feng Shui Painting", slug: "feng-shui-painting" },
      { label: "Wind Chimes", slug: "wind-chimes" },
    ],
  },
  {
    label: "Vastu & Yantras",
    slug: "vastu-yantras",
    subs: [
      { label: "Vastu Remedies", slug: "vastu-remedies" },
      { label: "Vastu Yantras", slug: "vastu-yantras" },
      { label: "Vastu Enhancer", slug: "vastu-enhancer" },
      { label: "Vastu Paintings", slug: "vastu-paintings" },
      { label: "Vastu Pyramid", slug: "vastu-pyramid" },
    ],
  },
  {
    label: "Handicraft",
    slug: "handicraft",
    subs: [
      { label: "Marble & Stone Handicraft", slug: "marble-stone-handicraft" },
      { label: "Metal Handicraft", slug: "metal-handicraft" },
    ],
  },
  {
    label: "Dowsing",
    slug: "dowsing",
    subs: [
      { label: "Dowsing Pendulum", slug: "dowsing-pendulum" },
      { label: "L Dowsing Rod", slug: "l-dowsing-rod" },
    ],
  },
];

/** Flat list of every main-category label. */
export const MAIN_CATEGORIES: string[] = TAXONOMY.map((c) => c.label);

/** All known sub-category labels (used for client-side validation only). */
export const ALL_SUB_CATEGORIES: string[] = TAXONOMY.flatMap((c) =>
  c.subs.map((s) => s.label),
);

/**
 * Look up a main-category node by either its display label OR its slug.
 * Returns null if not found — caller should treat unknown values as
 * legacy/un-migrated data and just display the raw string.
 */
export function findMain(value: string | null | undefined): CategoryNode | null {
  if (!value) return null;
  const v = value.trim().toLowerCase();
  return (
    TAXONOMY.find((c) => c.label.toLowerCase() === v || c.slug === v) ?? null
  );
}

/** Sub-categories belonging to one OR MORE selected main labels. */
export function subsForMains(mainLabels: string[]): { label: string; slug: string }[] {
  if (mainLabels.length === 0) {
    return TAXONOMY.flatMap((c) => c.subs);
  }
  return mainLabels
    .map((m) => findMain(m))
    .filter((c): c is CategoryNode => c !== null)
    .flatMap((c) => c.subs);
}

/** Build breadcrumb trail given (category, sub_category) values from the DB. */
export function categoryTrail(
  category: string | null | undefined,
  subCategory: string | null | undefined,
): { label: string; href: string }[] {
  const trail: { label: string; href: string }[] = [];
  if (category && category.trim()) {
    trail.push({
      label: category.trim(),
      href: `/products?category=${encodeURIComponent(category.trim())}`,
    });
  }
  if (subCategory && subCategory.trim()) {
    trail.push({
      label: subCategory.trim(),
      href: `/products?category=${encodeURIComponent(category?.trim() ?? "")}&sub_category=${encodeURIComponent(subCategory.trim())}`,
    });
  }
  return trail;
}
