import { NextResponse } from "next/server";
import { getAdminSql } from "@/lib/admin-db";
import { getClientMeta, requireAdmin, writeAuditLog } from "@/lib/admin-auth";

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "overview", "view");
  if (!auth.ok) return auth.response;

  if (!["super_admin", "admin", "customer_care"].includes(auth.user.role)) {
    return NextResponse.json(
      { error: "Read-only support mode is only available for super_admin, admin, and customer_care." },
      { status: 403 }
    );
  }

  const body = (await request.json()) as { enabled?: boolean };
  const nextEnabled = Boolean(body.enabled);
  const { ip, userAgent } = getClientMeta(request);

  const sql = getAdminSql();
  await sql`
    UPDATE admin_sessions SET read_only_support = ${nextEnabled}
    WHERE token_hash = ${auth.tokenHash}
  `;

  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: nextEnabled ? "support_readonly_start" : "support_readonly_end",
    resource: "auth",
    entityId: auth.user.id,
    oldValue: { readOnlySupport: auth.user.readOnlySupport },
    newValue: { readOnlySupport: nextEnabled },
    reason: nextEnabled ? "Enabled read-only support mode" : "Exited read-only support mode",
    ipAddress: ip,
    userAgent,
  });

  return NextResponse.json({ ok: true, readOnlySupport: nextEnabled });
}
