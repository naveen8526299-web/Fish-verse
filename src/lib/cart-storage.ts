import type { CartEntry } from "./cart-utils";

const CART_STORAGE_KEY = "fisso_cart_v1";
export const CART_UPDATED_EVENT = "fisso:cart-updated";

export interface ShopCartMeta {
  slug: string;
  name: string;
}

export interface PersistedCartSnapshot {
  items: CartEntry[];
  shopId: string | null;
  shopSlug: string | null;
  shopName: string | null;
  shopMetaById: Record<string, ShopCartMeta>;
  updatedAt: number;
}

export interface ShopCartGroup {
  shopId: string;
  shopSlug: string | null;
  shopName: string;
  items: CartEntry[];
  itemCount: number;
}

const noteKey = (n?: string) => (n || "").trim().toLowerCase();

export function readPersistedCart(): PersistedCartSnapshot {
  if (typeof window === "undefined") {
    return {
      items: [],
      shopId: null,
      shopSlug: null,
      shopName: null,
      shopMetaById: {},
      updatedAt: 0,
    };
  }
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) {
      return {
        items: [],
        shopId: null,
        shopSlug: null,
        shopName: null,
        shopMetaById: {},
        updatedAt: 0,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedCartSnapshot>;
    const items = Array.isArray(parsed.items)
      ? parsed.items.filter(
          (i) => i && i.product && typeof i.product.id === "string" && typeof i.weightGrams === "number"
        )
      : [];
    const shopMetaById: Record<string, ShopCartMeta> =
      parsed.shopMetaById && typeof parsed.shopMetaById === "object"
        ? { ...parsed.shopMetaById }
        : {};
    // Backfill legacy single-shop cart entries cleanly
    if (items.length > 0 && parsed.shopId && !shopMetaById[parsed.shopId]) {
      shopMetaById[parsed.shopId] = {
        slug: parsed.shopSlug || parsed.shopId,
        name: parsed.shopName || "Local Shop",
      };
    }
    const firstShopId = items.length > 0 ? items[0].product.shopId : null;
    const firstMeta = firstShopId ? shopMetaById[firstShopId] : null;
    return {
      items,
      shopId: firstShopId,
      shopSlug: firstMeta?.slug ?? (items.length > 0 ? parsed.shopSlug || null : null),
      shopName: firstMeta?.name ?? (items.length > 0 ? parsed.shopName || null : null),
      shopMetaById,
      updatedAt: Number(parsed.updatedAt || 0),
    };
  } catch {
    return {
      items: [],
      shopId: null,
      shopSlug: null,
      shopName: null,
      shopMetaById: {},
      updatedAt: 0,
    };
  }
}

export function groupCartByShop(snapshot: {
  items: CartEntry[];
  shopSlug?: string | null;
  shopName?: string | null;
  shopMetaById?: Record<string, ShopCartMeta>;
}): ShopCartGroup[] {
  const map = new Map<string, ShopCartGroup>();
  for (const entry of snapshot.items) {
    const sid = entry.product.shopId;
    if (!sid) continue;
    let group = map.get(sid);
    if (!group) {
      const meta = snapshot.shopMetaById?.[sid];
      group = {
        shopId: sid,
        shopSlug: meta?.slug ?? (snapshot.shopSlug || sid),
        shopName: meta?.name ?? (snapshot.shopName || "Local Shop"),
        items: [],
        itemCount: 0,
      };
      map.set(sid, group);
    }
    group.items.push(entry);
    group.itemCount += 1;
  }
  return Array.from(map.values());
}

export function writePersistedCart(
  items: CartEntry[],
  meta?: { shopSlug?: string | null; shopName?: string | null },
  shopMetaByIdOverride?: Record<string, ShopCartMeta>
): void {
  if (typeof window === "undefined") return;
  try {
    const shopMetaById: Record<string, ShopCartMeta> = { ...(shopMetaByIdOverride || {}) };
    if (items.length > 0) {
      const firstId = items[0].product.shopId;
      if (meta?.shopSlug || meta?.shopName) {
        shopMetaById[firstId] = {
          slug: meta.shopSlug || shopMetaById[firstId]?.slug || firstId,
          name: meta.shopName || shopMetaById[firstId]?.name || "Local Shop",
        };
      }
    }
    const activeShopIds = new Set(items.map((i) => i.product.shopId));
    for (const key of Object.keys(shopMetaById)) {
      if (!activeShopIds.has(key)) delete shopMetaById[key];
    }
    const firstShopId = items.length > 0 ? items[0].product.shopId : null;
    const firstMeta = firstShopId ? shopMetaById[firstShopId] : null;
    const next: PersistedCartSnapshot = {
      items,
      shopId: firstShopId,
      shopSlug: firstMeta?.slug ?? (items.length > 0 ? meta?.shopSlug ?? null : null),
      shopName: firstMeta?.name ?? (items.length > 0 ? meta?.shopName ?? null : null),
      shopMetaById,
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT, { detail: next }));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Updates ONLY the items belonging to `targetShopId`, leaving items saved
 * from other independent local shops completely untouched (multi-shop safe!).
 */
export function writeShopItemsIntoPersistedCart(
  targetShopId: string,
  shopItems: CartEntry[],
  meta?: { shopSlug?: string | null; shopName?: string | null }
): void {
  const current = readPersistedCart();
  const otherItems = current.items.filter((i) => i.product.shopId !== targetShopId);
  const nextMetaMap: Record<string, ShopCartMeta> = { ...current.shopMetaById };
  if (shopItems.length > 0) {
    nextMetaMap[targetShopId] = {
      slug: meta?.shopSlug || nextMetaMap[targetShopId]?.slug || targetShopId,
      name: meta?.shopName || nextMetaMap[targetShopId]?.name || "Local Shop",
    };
  } else {
    delete nextMetaMap[targetShopId];
  }
  const merged = [...otherItems, ...shopItems];
  writePersistedCart(merged, undefined, nextMetaMap);
}

export function clearPersistedCart(): void {
  writePersistedCart([], undefined, {});
}

export function clearShopFromCart(shopId: string): void {
  writeShopItemsIntoPersistedCart(shopId, []);
}

/**
 * Multi-shop safe cart append: preserves items from other independent shops
 * so customers can browse Fish Shop A and Chicken Shop B, then check out each separately.
 */
export function appendPersistedCartItem(
  entry: CartEntry,
  meta: { shopSlug: string; shopName: string }
): { replacedShop: boolean; addedToMultiShop: boolean; count: number; shopCount: number } {
  const current = readPersistedCart();
  const hadOtherShop = current.items.some((i) => i.product.shopId !== entry.product.shopId);
  const idx = current.items.findIndex(
    (c) =>
      c.product.shopId === entry.product.shopId &&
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
  const nextMetaById: Record<string, ShopCartMeta> = {
    ...current.shopMetaById,
    [entry.product.shopId]: {
      slug: meta.shopSlug || entry.product.shopId,
      name: meta.shopName || "Local Shop",
    },
  };
  writePersistedCart(next, undefined, nextMetaById);
  const shopCount = new Set(next.map((i) => i.product.shopId)).size;
  return {
    replacedShop: false,
    addedToMultiShop: hadOtherShop,
    count: next.length,
    shopCount,
  };
}

export function adjustPersistedCartItemWeight(
  shopId: string,
  productId: string,
  cutStyle: string,
  cleaningNote: string | undefined,
  deltaGrams: number
): void {
  const current = readPersistedCart();
  const next = current.items
    .map((i) => {
      if (
        i.product.shopId === shopId &&
        i.product.id === productId &&
        i.cutStyle === cutStyle &&
        noteKey(i.cleaningNote) === noteKey(cleaningNote)
      ) {
        return { ...i, weightGrams: i.weightGrams + deltaGrams };
      }
      return i;
    })
    .filter((i) => i.weightGrams >= 100);
  writePersistedCart(next, undefined, current.shopMetaById);
}
