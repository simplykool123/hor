import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase } from "@/lib/supabase";

interface ShoppingModeContextValue {
  isShoppingMode: boolean;
  websiteOpen: boolean;
  loading: boolean;
}

const ShoppingModeContext = createContext<ShoppingModeContextValue>({
  isShoppingMode: false,
  websiteOpen: true,
  loading: true,
});

interface CachedSettings {
  isShoppingMode: boolean;
  websiteOpen: boolean;
}

let cachedValue: CachedSettings | null = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 60_000;

export function ShoppingModeProvider({ children }: { children: ReactNode }) {
  const [isShoppingMode, setIsShoppingMode] = useState(false);
  const [websiteOpen, setWebsiteOpen] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchSettings() {
      const now = Date.now();
      if (cachedValue !== null && now - cacheTimestamp < CACHE_TTL_MS) {
        setIsShoppingMode(cachedValue.isShoppingMode);
        setWebsiteOpen(cachedValue.websiteOpen);
        setLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from("settings")
          .select("key, value")
          .in("key", ["shopping_mode", "website_open"]) as {
            data: { key: string; value: string }[] | null;
            error: unknown;
          };

        if (error) {
          console.warn("Could not fetch site settings:", (error as { message?: string })?.message);
          setIsShoppingMode(false);
          setWebsiteOpen(true);
        } else {
          const rows = data ?? [];
          const shopping = rows.find((r) => r.key === "shopping_mode")?.value === "on";
          // Default to OPEN unless the row explicitly says 'off' — a missing
          // row should never accidentally take the site offline.
          const openRow = rows.find((r) => r.key === "website_open");
          const open = openRow ? openRow.value !== "off" : true;
          cachedValue = { isShoppingMode: shopping, websiteOpen: open };
          cacheTimestamp = now;
          setIsShoppingMode(shopping);
          setWebsiteOpen(open);
        }
      } catch (err) {
        console.warn("Site settings fetch failed:", err);
        setIsShoppingMode(false);
        setWebsiteOpen(true);
      } finally {
        setLoading(false);
      }
    }

    fetchSettings();
  }, []);

  return (
    <ShoppingModeContext.Provider value={{ isShoppingMode, websiteOpen, loading }}>
      {children}
    </ShoppingModeContext.Provider>
  );
}

export function useShoppingMode() {
  return useContext(ShoppingModeContext);
}

export function useSiteStatus() {
  return useContext(ShoppingModeContext);
}
