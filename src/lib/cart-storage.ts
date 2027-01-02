import type { CartEntry } from "./cart-utils";

const CART_STORAGE_KEY = "fisso_cart_v1";
export const CART_UPDATED_EVENT = "fisso:cart-updated";

export interface PersistedCartSnapshot {
  items: CartEntry[];
  shopId: string | null;
  shopSlug: string | null;
  shopName: string | null;
  updatedAt: number;
}

export function readPersistedCart(): PersistedCartSnapshot {
  if (typeof window === "undefined") {
    return { items: [], shopId: null, shopSlug: null, shopName: null, updatedAt: 0 };
  }
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return { items: [], shopId: null, shopSlug: null, shopName: null, updatedAt: 0 };
    const parsed = JSON.parse(raw) as Partial<PersistedCartSnapshot>;
    const items = Array.isArray(parsed.items)
      ? parsed.items.filter(
          (i) => i && i.product && typeof i.product.id === "string" && typeof i.weightGrams === "number"
        )
      : [];
    return {
      items,
      shopId: items.length > 0 ? parsed.shopId || items[0].product.shopId : null,
      shopSlug: items.length > 0 ? parsed.shopSlug || null : null,
      shopName: items.length > 0 ? parsed.shopName || null : null,
      updatedAt: Number(parsed.updatedAt || 0),
    };
  } catch {
    return { items: [], shopId: null, shopSlug: null, shopName: null, updatedAt: 0 };
  }
}

export function writePersistedCart(
  items: CartEntry[],
  meta?: { shopSlug?: string | null; shopName?: string | null }
): void {
  if (typeof window === "undefined") return;
  try {
    const next: PersistedCartSnapshot = {
      items,
      shopId: items.length > 0 ? items[0].product.shopId : null,
      shopSlug: items.length > 0 ? meta?.shopSlug ?? null : null,
      shopName: items.length > 0 ? meta?.shopName ?? null : null,
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT, { detail: next }));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearPersistedCart(): void {
  writePersistedCart([]);
}

export function appendPersistedCartItem(
  entry: CartEntry,
  meta: { shopSlug: string; shopName: string }
): { replacedShop: boolean; count: number } {
  const current = readPersistedCart();
  const sameShop = !current.shopId || current.shopId === entry.product.shopId;
  if (!sameShop) {
    writePersistedCart([entry], meta);
    return { replacedShop: true, count: 1 };
  }
  const noteKey = (n?: string) => (n || "").trim().toLowerCase();
  const idx = current.items.findIndex(
    (c) =>
      c.product.id === entry.product.id &&
      c.cutStyle === entry.cutStyle &&
      noteKey(c.cleaningNote) === noteKey(entry.cleaningNote)
  );
  const next = [...current.items];
  if (idx >= 0) {
    next[idx] = { ...next[idx], weightGrams: entry.weightGrams, cleaningNote: entry.cleaningNote };
  } else {
    next.push(entry);
  }
  writePersistedCart(next, {
    shopSlug: meta.shopSlug || current.shopSlug,
    shopName: meta.shopName || current.shopName,
  });
  return { replacedShop: false, count: next.length };
}
