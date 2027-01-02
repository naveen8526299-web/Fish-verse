import { NextResponse } from "next/server";
import { recordAdMetric } from "@/lib/categories-db";
import { checkSharedRateLimit } from "@/lib/rate-limit";
import { getClientIp, rateLimitExceededResponse } from "@/lib/security";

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
    metric?: "impression" | "click";
  };
  const adId = String(body.adId || "").trim();
  const metric = body.metric === "click" ? "click" : body.metric === "impression" ? "impression" : null;
  if (!adId || !metric || !/^[a-zA-Z0-9_-]{3,80}$/.test(adId)) {
    return NextResponse.json({ error: "Valid adId and metric are required." }, { status: 400 });
  }

  try {
    await recordAdMetric(adId, metric);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
