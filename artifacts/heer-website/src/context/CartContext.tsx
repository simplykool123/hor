import { createContext, useContext, useEffect, useState, useCallback, useMemo, type ReactNode } from "react";

export type CartItemKind = "product" | "bundle";

export interface CartItem {
  // Stable key — `product:UUID`, `product:UUID:variantUUID` (size/option line),
  // or `bundle:UUID`. Lets a product live in the cart standalone, inside a
  // bundle, AND once per chosen variant — all as separate lines.
  key: string;
  kind: CartItemKind;
  // Underlying product or bundle id.
  id: string;
  name: string;
  imageUrl: string | null;
  unit: string | null;
  unitPrice: number;
  quantity: number;
  slug: string;
  // Variant (size/option) chosen on a product line. Display-only on the
  // client; the server re-validates and re-prices via product_variants.
  variantId?: string;
  variantName?: string;
  // For bundles, a snapshot of contained products for the cart UI. The server
  // re-expands authoritatively at /verify, so this is display-only.
  bundleItems?: { product_id: string; product_name: string; quantity: number }[];
}

interface AddItemInput {
  kind?: CartItemKind;
  id: string;
  name: string;
  imageUrl: string | null;
  unit: string | null;
  unitPrice: number;
  slug: string;
  variantId?: string;
  variantName?: string;
  bundleItems?: { product_id: string; product_name: string; quantity: number }[];
}

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: AddItemInput, quantity?: number) => void;
  removeItem: (key: string) => void;
  setQuantity: (key: string, quantity: number) => void;
  clear: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

const STORAGE_KEY = "heer.cart.v2";
const LEGACY_STORAGE_KEY = "heer.cart.v1";

function buildKey(kind: CartItemKind, id: string, variantId?: string | null): string {
  if (kind === "product" && variantId) return `product:${id}:${variantId}`;
  return `${kind}:${id}`;
}

function readStored(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (it): it is CartItem =>
            it &&
            typeof it === "object" &&
            typeof it.key === "string" &&
            typeof it.id === "string" &&
            (it.kind === "product" || it.kind === "bundle") &&
            typeof it.name === "string" &&
            typeof it.unitPrice === "number" &&
            typeof it.quantity === "number" &&
            it.quantity > 0,
        );
      }
    }
    // Migrate v1 format (productId-only) → v2.
    const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy);
      if (Array.isArray(parsed)) {
        const migrated: CartItem[] = parsed
          .filter((it: unknown) => {
            const o = it as { productId?: unknown; name?: unknown; unitPrice?: unknown; quantity?: unknown };
            return (
              o &&
              typeof o.productId === "string" &&
              typeof o.name === "string" &&
              typeof o.unitPrice === "number" &&
              typeof o.quantity === "number" &&
              o.quantity > 0
            );
          })
          .map((it: unknown) => {
            const o = it as {
              productId: string;
              name: string;
              imageUrl: string | null;
              unit: string | null;
              unitPrice: number;
              quantity: number;
              slug: string;
            };
            return {
              key: buildKey("product", o.productId),
              kind: "product" as const,
              id: o.productId,
              name: o.name,
              imageUrl: o.imageUrl ?? null,
              unit: o.unit ?? null,
              unitPrice: o.unitPrice,
              quantity: o.quantity,
              slug: o.slug,
            };
          });
        try { window.localStorage.removeItem(LEGACY_STORAGE_KEY); } catch { /* ignore */ }
        return migrated;
      }
    }
    return [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => readStored());
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // storage full / disabled — silent.
    }
  }, [items]);

  const addItem = useCallback((input: AddItemInput, quantity = 1) => {
    if (quantity <= 0) return;
    const kind: CartItemKind = input.kind ?? "product";
    const key = buildKey(kind, input.id, input.variantId);
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.key === key);
      if (idx === -1) {
        return [
          ...prev,
          {
            key,
            kind,
            id: input.id,
            name: input.name,
            imageUrl: input.imageUrl,
            unit: input.unit,
            unitPrice: input.unitPrice,
            quantity,
            slug: input.slug,
            variantId: input.variantId,
            variantName: input.variantName,
            bundleItems: input.bundleItems,
          },
        ];
      }
      const next = [...prev];
      next[idx] = { ...next[idx], quantity: next[idx].quantity + quantity };
      return next;
    });
  }, []);

  const removeItem = useCallback((key: string) => {
    setItems((prev) => prev.filter((i) => i.key !== key));
  }, []);

  const setQuantity = useCallback((key: string, quantity: number) => {
    setItems((prev) => {
      if (quantity <= 0) return prev.filter((i) => i.key !== key);
      return prev.map((i) => (i.key === key ? { ...i, quantity } : i));
    });
  }, []);

  const clear = useCallback(() => setItems([]), []);
  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const { itemCount, subtotal } = useMemo(() => {
    let count = 0;
    let total = 0;
    for (const it of items) {
      count += it.quantity;
      total += it.unitPrice * it.quantity;
    }
    return { itemCount: count, subtotal: total };
  }, [items]);

  const value: CartContextValue = {
    items,
    itemCount,
    subtotal,
    isOpen,
    openCart,
    closeCart,
    addItem,
    removeItem,
    setQuantity,
    clear,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return ctx;
}
