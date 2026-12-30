import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";
import { getIstDateIso, runAutomatedOfferEmailCampaign } from "@/lib/email-offers";

export const dynamic = "force-dynamic";

function isAuthorizedCron(request: Request): { ok: true } | { ok: false; status: 401 | 503 } {
  const configured = (process.env.CRON_SECRET || "").trim();
  if (!configured) return { ok: false, status: 503 };
  const authHeader = request.headers.get("authorization") || "";
  const expected = `Bearer ${configured}`;
  const a = Buffer.from(authHeader);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, status: 401 };
  }
  return { ok: true };
}

export async function GET(request: Request) {
  const auth = isAuthorizedCron(request);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.status === 503 ? "CRON_SECRET not configured." : "Unauthorized cron call." },
      { status: auth.status }
    );
  }
  const summary = await runAutomatedOfferEmailCampaign({
    campaignKey: `daily_offers_${getIstDateIso()}`,
    limit: 50,
  });
  return NextResponse.json(summary, {
    status: summary.ok ? 200 : 502,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "offers", "create");
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as {
    dryRun?: boolean;
    customHeadline?: string;
    customMessage?: string;
    campaignKey?: string;
  };
  const campaignKey =
    typeof body.campaignKey === "string" && body.campaignKey.trim()
      ? body.campaignKey.trim().slice(0, 64)
      : `manual_offers_${getIstDateIso()}_${Date.now()}`;

  const summary = await runAutomatedOfferEmailCampaign({
    campaignKey: body.dryRun ? `daily_offers_${getIstDateIso()}` : campaignKey,
    dryRun: Boolean(body.dryRun),
    customHeadline: body.customHeadline,
    customMessage: body.customMessage,
    limit: 100,
  });

  if (!body.dryRun) {
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "offer_email_campaign_send",
      resource: "offers",
      entityId: campaignKey,
      newValue: {
        eligibleCount: summary.eligibleCount,
        sentCount: summary.sentCount,
        failedCount: summary.failedCount,
      },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
  }

  return NextResponse.json(summary, {
    headers: { "Cache-Control": "no-store" },
  });
}
