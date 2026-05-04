#!/usr/bin/env node
/**
 * Generate public/sitemap.xml from the canonical taxonomy + every published
 * product. Run before deploy:  node scripts/generate-sitemap.mjs
 *
 * Reads SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY from env (already present
 * in the Replit environment via the api-server). Falls back to an empty
 * product list (still emits taxonomy + static routes) if Supabase is
 * unreachable so the script never blocks a deploy.
 */
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SITE = process.env.SITE_ORIGIN ?? "https://houseofremediesbyheer.com";

// Mirror of src/lib/categories.ts — kept in sync manually because the script
// runs in plain Node without the TS compiler. If you add a main category to
// the canonical taxonomy, mirror it here.
const TAXONOMY = [
  { label: "Crystals",        subs: ["Crystal Bracelets for Men & Women","Tumbled Stone / Pebbles","Crystal Rings","Raw, Rough & Rocks","Healing Necklace | Jaap Mala","Healing Bags","Pendants","Zibu Symbols / Grabovoi Numbers","Zodiac Crystal Bags","Crystal Angels","Crystal Sphere (Balls)","Crystal Grid","Crystal Pyramids","Wands","Personal Pocket Stone"] },
  { label: "Pyramids",        subs: ["Copper Pyramid","Brass Pyramid","Lead Pyramid","Zinc Pyramid","Wooden Pyramid","Jiten Pyramids","Personal Pyramids"] },
  { label: "Feng Shui",       subs: ["Feng Shui Products","Feng Shui Crystals","Feng Shui Painting","Wind Chimes"] },
  { label: "Vastu & Yantras", subs: ["Vastu Remedies","Vastu Yantras","Vastu Enhancer","Vastu Paintings","Vastu Pyramid"] },
  { label: "Handicraft",      subs: ["Marble & Stone Handicraft","Metal Handicraft"] },
  { label: "Dowsing",         subs: ["Dowsing Pendulum","L Dowsing Rod"] },
];

const STATIC_ROUTES = [
  { loc: "/",            priority: "1.0", changefreq: "weekly" },
  { loc: "/products",    priority: "0.9", changefreq: "daily"  },
  { loc: "/bundles",     priority: "0.8", changefreq: "weekly" },
  { loc: "/vastu-guide", priority: "0.7", changefreq: "monthly"},
  { loc: "/contact",     priority: "0.5", changefreq: "yearly" },
];

function escapeXml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"})[c]);
}

async function fetchProductSlugs() {
  const base = process.env.SUPABASE_URL;
  const key  = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) {
    console.warn("[sitemap] SUPABASE_URL/SERVICE_ROLE not set — emitting sitemap without product URLs");
    return [];
  }
  try {
    const url = `${base.replace(/\/$/, "")}/rest/v1/product_web_meta?select=slug,updated_at&is_published=eq.true`;
    const res = await fetch(url, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    if (!res.ok) throw new Error(`Supabase ${res.status}`);
    const rows = await res.json();
    return rows.filter((r) => r.slug).map((r) => ({ slug: r.slug, lastmod: r.updated_at }));
  } catch (err) {
    console.warn("[sitemap] Failed to fetch product slugs:", err.message);
    return [];
  }
}

const products = await fetchProductSlugs();
const today = new Date().toISOString().slice(0, 10);

const urls = [];

for (const r of STATIC_ROUTES) {
  urls.push({ loc: SITE + r.loc, lastmod: today, changefreq: r.changefreq, priority: r.priority });
}

// One canonical URL per main + per (main, sub) pair.
for (const cat of TAXONOMY) {
  urls.push({
    loc: `${SITE}/products?category=${encodeURIComponent(cat.label)}`,
    lastmod: today, changefreq: "weekly", priority: "0.8",
  });
  for (const sub of cat.subs) {
    urls.push({
      loc: `${SITE}/products?category=${encodeURIComponent(cat.label)}&sub_category=${encodeURIComponent(sub)}`,
      lastmod: today, changefreq: "weekly", priority: "0.7",
    });
  }
}

for (const p of products) {
  urls.push({
    loc: `${SITE}/products/${p.slug}`,
    lastmod: p.lastmod ? p.lastmod.slice(0, 10) : today,
    changefreq: "weekly",
    priority: "0.9",
  });
}

const xml =
  `<?xml version="1.0" encoding="UTF-8"?>\n` +
  `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls.map((u) =>
    `  <url>\n` +
    `    <loc>${escapeXml(u.loc)}</loc>\n` +
    `    <lastmod>${u.lastmod}</lastmod>\n` +
    `    <changefreq>${u.changefreq}</changefreq>\n` +
    `    <priority>${u.priority}</priority>\n` +
    `  </url>`
  ).join("\n") + "\n</urlset>\n";

const outPath = resolve(__dirname, "..", "public", "sitemap.xml");
await writeFile(outPath, xml, "utf8");
console.log(`[sitemap] wrote ${urls.length} URLs → ${outPath}`);
