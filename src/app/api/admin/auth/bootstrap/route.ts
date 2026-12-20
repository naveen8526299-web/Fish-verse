import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import {
  countAdminUsers,
  createAdminSession,
  getClientMeta,
  hashAdminPassword,
  setAdminSessionCookie,
  writeAuditLog,
} from "@/lib/admin-auth";

/**
 * First Super Admin bootstrap endpoint.
 * Strictly locked out once ANY admin account exists in admin_users.
 */
export async function POST(request: Request) {
  try {
    await ensureAdminSchema();
    const existing = await countAdminUsers();
    if (existing > 0) {
      return NextResponse.json(
        { error: "Bootstrap disabled: a Super Admin already exists. Sign in at /admin/login." },
        { status: 403 }
      );
    }

    const body = (await request.json()) as {
      email?: string;
      fullName?: string;
      password?: string;
    };
    const email = String(body.email || "").trim().toLowerCase();
    const fullName = String(body.fullName || "").trim();
    const password = String(body.password || "");

    if (!email.includes("@") || fullName.length < 2 || password.length < 8) {
      return NextResponse.json(
        { error: "Provide a valid email, full name, and password (min 8 chars)." },
        { status: 400 }
      );
    }

    const sql = getAdminSql();
    const id = `adm_${crypto.randomUUID()}`;
    const pwHash = hashAdminPassword(password);

    await sql`
      INSERT INTO admin_users (id, email, full_name, password_hash, active, totp_enabled, created_by)
      VALUES (${id}, ${email}, ${fullName}, ${pwHash}, TRUE, FALSE, 'bootstrap')
    `;
    await sql`
      INSERT INTO user_roles (user_id, role, created_by)
      VALUES (${id}, 'super_admin', ${id})
    `;

    const { ip, userAgent } = getClientMeta(request);
    const { rawToken, expiresAt } = await createAdminSession({
      userId: id,
      aal: "aal1",
      ip,
      userAgent,
    });
    await setAdminSessionCookie(rawToken, expiresAt);

    await writeAuditLog({
      actorUserId: id,
      actorEmail: email,
      actorRole: "super_admin",
      action: "bootstrap_super_admin",
      resource: "admin_users",
      entityId: id,
      newValue: { email, fullName, role: "super_admin" },
      reason: "Initial Super Admin setup",
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json({
      ok: true,
      nextStep: "/admin/mfa-setup",
    });
  } catch {
    return NextResponse.json({ error: "Bootstrap failed." }, { status: 500 });
  }
}
