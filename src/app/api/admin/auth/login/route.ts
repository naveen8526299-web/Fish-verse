import { NextResponse } from "next/server";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import {
  checkLoginRateLimit,
  createAdminSession,
  getClientMeta,
  recordLoginAttempt,
  setAdminSessionCookie,
  verifyAdminPassword,
  writeAuditLog,
} from "@/lib/admin-auth";

export async function POST(request: Request) {
  try {
    await ensureAdminSchema();
    const { ip, userAgent } = getClientMeta(request);
    const body = (await request.json()) as { email?: string; password?: string };
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }

    const rate = await checkLoginRateLimit(email, ip);
    if (rate.blocked) {
      return NextResponse.json(
        {
          error: `Too many failed attempts. Account/IP locked for ${rate.lockoutMinutes} minutes.`,
          code: "RATE_LIMITED",
        },
        { status: 429 }
      );
    }

    const sql = getAdminSql();
    const rows = await sql`
      SELECT u.id, u.email, u.full_name, u.password_hash, u.active, u.totp_enabled, ur.role
      FROM admin_users u
      JOIN user_roles ur ON ur.user_id = u.id
      WHERE LOWER(u.email) = ${email}
      LIMIT 1
    `;

    if (rows.length === 0) {
      await recordLoginAttempt(email, ip, false, "unknown_email");
      return NextResponse.json({ error: "Invalid admin email or password." }, { status: 401 });
    }

    const user = rows[0];
    if (!user.active) {
      await recordLoginAttempt(email, ip, false, "inactive_user");
      return NextResponse.json({ error: "This admin account has been deactivated." }, { status: 403 });
    }

    if (!verifyAdminPassword(password, String(user.password_hash))) {
      await recordLoginAttempt(email, ip, false, "wrong_password");
      return NextResponse.json({ error: "Invalid admin email or password." }, { status: 401 });
    }

    await recordLoginAttempt(email, ip, true, "password_ok");
    const { rawToken, expiresAt } = await createAdminSession({
      userId: String(user.id),
      aal: "aal1",
      ip,
      userAgent,
    });
    await setAdminSessionCookie(rawToken, expiresAt);

    await writeAuditLog({
      actorUserId: String(user.id),
      actorEmail: String(user.email),
      actorRole: String(user.role),
      action: "admin_login_aal1",
      resource: "auth",
      entityId: String(user.id),
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json({
      ok: true,
      aal: "aal1",
      totpEnabled: Boolean(user.totp_enabled),
      nextStep: user.totp_enabled ? "/admin/mfa-verify" : "/admin/mfa-setup",
    });
  } catch {
    return NextResponse.json({ error: "Unable to sign in right now." }, { status: 500 });
  }
}
