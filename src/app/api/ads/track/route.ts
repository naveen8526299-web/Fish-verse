import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { recordAdMetric } from "@/lib/categories-db";
import { getAdminSql } from "@/lib/admin-db";
import { computeAdEventKey } from "@/lib/ads-templates";
import { checkSharedRateLimit } from "@/lib/rate-limit";
import { getClientIp, rateLimitExceededResponse } from "@/lib/security";

// Note: 'order_attributed' is intentionally SERVER-ONLY inside /api/marketplace create_order
const ALLOWED_CLIENT_METRICS = new Set(["impression", "click", "product_view", "cart_add"]);

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = await checkSharedRateLimit({
    scope: "ad_metric",
    identifier: ip || "anon",
    maxHits: 120,
    windowSeconds: 60,
  });
  if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSec);

  const body = (await request.json().catch(() => ({}))) as {
    adId?: string;
    metric?: string;
  };
  const adId = String(body.adId || "").trim();
  const metric = String(body.metric || "").trim() as
    | "impression"
    | "click"
    | "product_view"
    | "cart_add";

  if (!adId || !ALLOWED_CLIENT_METRICS.has(metric) || !/^[a-zA-Z0-9_-]{3,80}$/.test(adId)) {
    return NextResponse.json({ error: "Valid adId and metric are required." }, { status: 400 });
  }

  try {
    const ua = request.headers.get("user-agent") || "ua";
    const actorId = crypto
      .createHash("sha256")
      .update(`${ip || "anon"}|${ua.slice(0, 80)}`)
      .digest("hex")
      .slice(0, 24);
    const eventKey = computeAdEventKey({ adId, metric, actorId });

    // Attach real shop_id / category when ad exists so breakdowns stay accurate
    let shopId: string | null = null;
    let targetCategory: string | null = null;
    try {
      const sql = getAdminSql();
      const rows = await sql`
        SELECT shop_id, target_category FROM shop_advertisements WHERE id = ${adId} LIMIT 1
      `;
      if (rows.length === 0) {
        return NextResponse.json({ ok: false, error: "Ad not found." }, { status: 404 });
      }
      shopId = rows[0].shop_id ? String(rows[0].shop_id) : null;
      targetCategory = rows[0].target_category ? String(rows[0].target_category) : null;
    } catch {
      return NextResponse.json({ ok: false }, { status: 500 });
    }

    const recorded = await recordAdMetric(adId, metric, {
      eventKey,
      shopId,
      targetCategory,
    });
    return NextResponse.json({ ok: true, deduped: !recorded });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
