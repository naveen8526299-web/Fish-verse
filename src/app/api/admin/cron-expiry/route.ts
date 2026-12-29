import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { checkExpiringSubscriptionsAndNudges } from "@/lib/partner-ops-db";
import { requireAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

function isAuthorizedCronRequest(request: Request): { ok: true } | { ok: false; status: 401 | 503 } {
  const configured = (process.env.CRON_SECRET || "").trim();
  if (!configured) {
    return { ok: false, status: 503 };
  }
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
  const auth = isAuthorizedCronRequest(request);
  if (!auth.ok) {
    return NextResponse.json(
      {
        error:
          auth.status === 503
            ? "CRON_SECRET is not configured."
            : "Unauthorized cron invocation.",
      },
      { status: auth.status }
    );
  }
  const result = await checkExpiringSubscriptionsAndNudges();
  return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "settings", "update");
  if (!auth.ok) return auth.response;
  const result = await checkExpiringSubscriptionsAndNudges();
  return NextResponse.json({ ok: true, ...result });
}
