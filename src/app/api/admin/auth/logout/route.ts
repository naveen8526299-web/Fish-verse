import { NextResponse } from "next/server";
import { getAdminSql } from "@/lib/admin-db";
import {
  clearAdminSessionCookie,
  getAdminSession,
  getClientMeta,
  writeAuditLog,
} from "@/lib/admin-auth";

export async function POST(request: Request) {
  const { ip, userAgent } = getClientMeta(request);
  const sess = await getAdminSession().catch(() => null);
  if (sess) {
    const sql = getAdminSql();
    await sql`DELETE FROM admin_sessions WHERE token_hash = ${sess.tokenHash}`.catch(() => {});
    await writeAuditLog({
      actorUserId: sess.user.id,
      actorEmail: sess.user.email,
      actorRole: sess.user.role,
      action: "admin_logout",
      resource: "auth",
      entityId: sess.user.id,
      ipAddress: ip,
      userAgent,
    }).catch(() => {});
  }
  await clearAdminSessionCookie();
  return NextResponse.json({ ok: true });
}
