import { NextResponse } from "next/server";
import { checkExpiringSubscriptionsAndNudges } from "@/lib/partner-ops-db";
import { requireAdmin } from "@/lib/admin-auth";

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "settings", "update");
  if (!auth.ok) return auth.response;
  const result = await checkExpiringSubscriptionsAndNudges();
  return NextResponse.json({ ok: true, ...result });
}
