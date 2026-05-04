/**
 * Live product taxonomy hook.
 *
 * Single source of truth for the navigation menu and the products-page
 * sub-category facet. Reads DISTINCT (category, sub_category) values from
 * the `products` table so that whenever the ERP team adds, renames, or
 * deletes a category in Supabase the website reflects it on the next
 * page load — no code changes required.
 *
 * Cached at module level so we only hit Supabase once per session.
 * Components consume it via the `useTaxonomy()` hook below.
 */
import { useEffect, useState } from "react";
import { supabase } from "./supabase";

export type LiveCategoryNode = {
  label: string;
  slug: string;
  subs: { label: string; slug: string }[];
};

/** URL-/key-safe slug derived from a display label. */
export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

let cachedPromise: Promise<LiveCategoryNode[]> | null = null;

function loadLiveTaxonomy(): Promise<LiveCategoryNode[]> {
  if (cachedPromise) return cachedPromise;
  cachedPromise = (async () => {
    const { data, error } = await supabase
      .from("products")
      .select("category, sub_category")
      .eq("is_active", true)
      .eq("show_on_website", true);
    if (error) {
      // Bust the cache on failure so the next render retries.
      cachedPromise = null;
      return [];
    }
    const rows = (data ?? []) as { category: string | null; sub_category: string | null }[];
    const grouped = new Map<string, Set<string>>();
    for (const r of rows) {
      const cat = r.category?.trim();
      if (!cat) continue;
      if (!grouped.has(cat)) grouped.set(cat, new Set());
      const sub = r.sub_category?.trim();
      if (sub) grouped.get(cat)!.add(sub);
    }
    return Array.from(grouped.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([label, subSet]) => ({
        label,
        slug: slugify(label),
        subs: Array.from(subSet)
          .sort((a, b) => a.localeCompare(b))
          .map((s) => ({ label: s, slug: slugify(s) })),
      }));
  })();
  return cachedPromise;
}

/**
 * Subscribe to the live taxonomy. Returns the current snapshot plus a
 * `loading` flag so callers can render a skeleton on first paint.
 */
export function useTaxonomy(): { taxonomy: LiveCategoryNode[]; loading: boolean } {
  const [state, setState] = useState<{ taxonomy: LiveCategoryNode[]; loading: boolean }>({
    taxonomy: [],
    loading: true,
  });
  useEffect(() => {
    let cancelled = false;
    loadLiveTaxonomy().then((t) => {
      if (!cancelled) setState({ taxonomy: t, loading: false });
    });
    return () => { cancelled = true; };
  }, []);
  return state;
}

/**
 * Sub-categories belonging to one OR MORE selected main labels, computed
 * from the live taxonomy. Empty `mainLabels` returns every sub across all
 * mains so power users can still drill in.
 */
export function liveSubsForMains(
  taxonomy: LiveCategoryNode[],
  mainLabels: string[],
): { label: string; slug: string }[] {
  if (mainLabels.length === 0) return taxonomy.flatMap((c) => c.subs);
  const wanted = new Set(mainLabels.map((m) => m.trim().toLowerCase()));
  return taxonomy
    .filter((c) => wanted.has(c.label.toLowerCase()))
    .flatMap((c) => c.subs);
}
