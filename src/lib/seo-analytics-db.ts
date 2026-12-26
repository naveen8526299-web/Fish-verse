import crypto from "node:crypto";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";

let analyticsInit = false;
let analyticsInitPromise: Promise<void> | null = null;

export const ALLOWED_SEO_EVENTS = [
  "storefront_visit",
  "product_click",
  "whatsapp_click",
  "phone_click",
  "maps_click",
  "add_to_cart",
  "checkout_start",
  "order_complete",
  "category_view",
  "search_query",
] as const;

export type SeoAnalyticsEventType = (typeof ALLOWED_SEO_EVENTS)[number];

export async function ensureSeoAnalyticsSchema(): Promise<void> {
  if (analyticsInit) return;
  if (analyticsInitPromise) return analyticsInitPromise;

  analyticsInitPromise = (async () => {
    const sql = getAdminSql();
    try {
      const probe = await sql`
        SELECT (to_regclass('public.seo_analytics_events') IS NOT NULL) AS ready
      `;
      if (probe[0]?.ready) {
        analyticsInit = true;
        return;
      }
    } catch {
      // Fall through to DDL init
    }

    await ensureAdminSchema();
    await sql`
      CREATE TABLE IF NOT EXISTS seo_analytics_events (
        id TEXT PRIMARY KEY,
        shop_id TEXT,
        product_id TEXT,
        category_slug TEXT,
        event_type TEXT NOT NULL,
        search_term TEXT,
        referrer_host TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_seo_ev_shop ON seo_analytics_events (shop_id, event_type, created_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_seo_ev_type ON seo_analytics_events (event_type, created_at DESC)`;

    analyticsInit = true;
  })().catch((err) => {
    analyticsInitPromise = null;
    throw err;
  });

  return analyticsInitPromise;
}

export async function recordSeoEvent(params: {
  eventType: SeoAnalyticsEventType;
  shopId?: string | null;
  productId?: string | null;
  categorySlug?: string | null;
  searchTerm?: string | null;
  referrerHost?: string | null;
}): Promise<void> {
  await ensureSeoAnalyticsSchema();
  const sql = getAdminSql();
  const id = `sev_${crypto.randomUUID()}`;
  const cleanSearch = params.searchTerm ? String(params.searchTerm).trim().slice(0, 60) : null;
  const cleanRef = params.referrerHost ? String(params.referrerHost).trim().slice(0, 80) : null;
  await sql`
    INSERT INTO seo_analytics_events (
      id, shop_id, product_id, category_slug, event_type, search_term, referrer_host
    ) VALUES (
      ${id}, ${params.shopId || null}, ${params.productId || null},
      ${params.categorySlug || null}, ${params.eventType}, ${cleanSearch}, ${cleanRef}
    )
  `;
}

export async function getShopSeoAnalytics(
  shopId: string,
  days = 30
): Promise<Record<string, number>> {
  await ensureSeoAnalyticsSchema();
  const sql = getAdminSql();
  const safeDays = Math.max(1, Math.min(365, Math.round(days)));
  const rows = await sql`
    SELECT event_type, COUNT(*)::int AS cnt
    FROM seo_analytics_events
    WHERE shop_id = ${shopId}
      AND created_at >= NOW() - (${safeDays} || ' days')::interval
    GROUP BY event_type
  `;
  const counts: Record<string, number> = {
    storefront_visit: 0,
    product_click: 0,
    whatsapp_click: 0,
    phone_click: 0,
    maps_click: 0,
    add_to_cart: 0,
    checkout_start: 0,
    order_complete: 0,
  };
  for (const r of rows) {
    counts[String(r.event_type)] = Number(r.cnt || 0);
  }
  return counts;
}

export async function getMarketplaceSeoFunnel(days = 30): Promise<{
  counts: Record<string, number>;
  topSearches: Array<{ term: string; count: number }>;
}> {
  await ensureSeoAnalyticsSchema();
  const sql = getAdminSql();
  const safeDays = Math.max(1, Math.min(365, Math.round(days)));
  const [evRows, searchRows] = await Promise.all([
    sql`
      SELECT event_type, COUNT(*)::int AS cnt
      FROM seo_analytics_events
      WHERE created_at >= NOW() - (${safeDays} || ' days')::interval
      GROUP BY event_type
    `,
    sql`
      SELECT LOWER(search_term) AS term, COUNT(*)::int AS cnt
      FROM seo_analytics_events
      WHERE event_type = 'search_query'
        AND search_term IS NOT NULL
        AND created_at >= NOW() - (${safeDays} || ' days')::interval
      GROUP BY 1
      ORDER BY cnt DESC
      LIMIT 10
    `,
  ]);
  const counts: Record<string, number> = {};
  for (const ev of ALLOWED_SEO_EVENTS) counts[ev] = 0;
  for (const r of evRows) counts[String(r.event_type)] = Number(r.cnt || 0);

  return {
    counts,
    topSearches: searchRows.map((r) => ({
      term: String(r.term),
      count: Number(r.cnt || 0),
    })),
  };
}
