import { NextResponse } from "next/server";
import {
  ALLOWED_SEO_EVENTS,
  getMarketplaceSeoFunnel,
  getShopSeoAnalytics,
  recordSeoEvent,
  type SeoAnalyticsEventType,
} from "@/lib/seo-analytics-db";
import { getAdminSession } from "@/lib/admin-auth";
import { readMarketplace } from "@/lib/marketplace";
import { getAuthenticatedOwner } from "@/lib/owner-auth";
import { checkSharedRateLimit } from "@/lib/rate-limit";
import { getClientIp, rateLimitExceededResponse } from "@/lib/security";

const EVENT_SET = new Set<string>(ALLOWED_SEO_EVENTS);

export async function POST(request: Request) {
  try {
    const rlEv = await checkSharedRateLimit({
      scope: "analytics_ev",
      identifier: getClientIp(request),
      maxHits: 60,
      windowSeconds: 60,
    });
    if (!rlEv.allowed) return rateLimitExceededResponse(rlEv.retryAfterSec);
    const body = (await request.json()) as {
      eventType?: string;
      shopId?: string;
      productId?: string;
      categorySlug?: string;
      searchTerm?: string;
    };
    const ev = String(body.eventType || "");
    if (!EVENT_SET.has(ev)) {
      return NextResponse.json({ error: "Invalid event type." }, { status: 400 });
    }
    let refHost: string | null = null;
    try {
      const ref = request.headers.get("referer");
      if (ref) refHost = new URL(ref).hostname;
    } catch {
      refHost = null;
    }

    await recordSeoEvent({
      eventType: ev as SeoAnalyticsEventType,
      shopId: body.shopId ? String(body.shopId).slice(0, 64) : null,
      productId: body.productId ? String(body.productId).slice(0, 64) : null,
      categorySlug: body.categorySlug ? String(body.categorySlug).slice(0, 32) : null,
      searchTerm: body.searchTerm ? String(body.searchTerm).slice(0, 60) : null,
      referrerHost: refHost,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}

export async function GET(request: Request) {
  const [state, adminSess] = await Promise.all([
    readMarketplace(),
    getAdminSession().catch(() => null),
  ]);
  const owner = await getAuthenticatedOwner(state);
  const isAdmin = Boolean(adminSess && adminSess.user.aal === "aal2");
  if (!owner && !isAdmin) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const url = new URL(request.url);
  const days = Math.max(1, Math.min(365, Number(url.searchParams.get("days") || 30)));
  const scope = url.searchParams.get("scope") || "shop";

  if (scope === "marketplace" && isAdmin) {
    const funnel = await getMarketplaceSeoFunnel(days);
    return NextResponse.json({ scope: "marketplace", days, ...funnel });
  }

  const shopId = isAdmin && url.searchParams.get("shopId")
    ? String(url.searchParams.get("shopId"))
    : owner!.shopId;
  const counts = await getShopSeoAnalytics(shopId, days);
  return NextResponse.json({ scope: "shop", shopId, days, counts });
}
