import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import { hashAdminPassword, requireAdmin, writeAuditLog } from "@/lib/admin-auth";
import { ADMIN_ROLES, type AdminRole } from "@/lib/admin-types";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "settings", "view");
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  const sql = getAdminSql();

  const [settingRows, permRows] = await Promise.all([
    sql`SELECT key, value, updated_by, updated_at FROM admin_settings ORDER BY key ASC`,
    sql`SELECT * FROM role_permissions ORDER BY role ASC, resource ASC`,
  ]);

  let adminUsers: unknown[] = [];
  if (auth.user.role === "super_admin") {
    adminUsers = await sql`
      SELECT u.id, u.email, u.full_name, u.active, u.totp_enabled, u.created_at, ur.role
      FROM admin_users u
      JOIN user_roles ur ON ur.user_id = u.id
      ORDER BY u.created_at ASC
    `;
  }

  const settings: Record<string, unknown> = {};
  for (const r of settingRows) settings[String(r.key)] = r.value;

  return NextResponse.json({
    settings,
    permissions: permRows,
    adminUsers,
    isSuperAdmin: auth.user.role === "super_admin",
  });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    action?: "save_setting" | "update_permission" | "create_admin" | "update_admin_role" | "toggle_admin_active";
    key?: string;
    value?: unknown;
    role?: AdminRole;
    resource?: string;
    field?: "can_view" | "can_create" | "can_update" | "can_delete" | "can_export" | "can_unmask_pii";
    checked?: boolean;
    email?: string;
    fullName?: string;
    password?: string;
    userId?: string;
    active?: boolean;
  };

  const action = body.action;
  if (!action) return NextResponse.json({ error: "action required." }, { status: 400 });

  // Strict super_admin-only routes: admin users & permissions matrix
  if (["update_permission", "create_admin", "update_admin_role", "toggle_admin_active"].includes(action)) {
    const auth = await requireAdmin(request, "admin_users", "update");
    if (!auth.ok) return auth.response;
    if (auth.user.role !== "super_admin") {
      return NextResponse.json({ error: "Only super_admin can manage admin accounts and permissions." }, { status: 403 });
    }
    await ensureAdminSchema();
    const sql = getAdminSql();

    if (action === "update_permission" && body.role && body.resource && body.field) {
      const allowedFields = ["can_view", "can_create", "can_update", "can_delete", "can_export", "can_unmask_pii"];
      if (!allowedFields.includes(body.field) || !ADMIN_ROLES.includes(body.role)) {
        return NextResponse.json({ error: "Invalid permission field or role." }, { status: 400 });
      }
      const val = Boolean(body.checked);
      if (body.field === "can_view") {
        await sql`UPDATE role_permissions SET can_view = ${val} WHERE role = ${body.role} AND resource = ${body.resource}`;
      } else if (body.field === "can_create") {
        await sql`UPDATE role_permissions SET can_create = ${val} WHERE role = ${body.role} AND resource = ${body.resource}`;
      } else if (body.field === "can_update") {
        await sql`UPDATE role_permissions SET can_update = ${val} WHERE role = ${body.role} AND resource = ${body.resource}`;
      } else if (body.field === "can_delete") {
        await sql`UPDATE role_permissions SET can_delete = ${val} WHERE role = ${body.role} AND resource = ${body.resource}`;
      } else if (body.field === "can_export") {
        await sql`UPDATE role_permissions SET can_export = ${val} WHERE role = ${body.role} AND resource = ${body.resource}`;
      } else if (body.field === "can_unmask_pii") {
        await sql`UPDATE role_permissions SET can_unmask_pii = ${val} WHERE role = ${body.role} AND resource = ${body.resource}`;
      }

      await writeAuditLog({
        actorUserId: auth.user.id,
        actorEmail: auth.user.email,
        actorRole: auth.user.role,
        action: "permission_matrix_update",
        resource: "admin_users",
        entityId: `${body.role}:${body.resource}`,
        newValue: { [body.field]: val },
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "create_admin") {
      const email = String(body.email || "").trim().toLowerCase();
      const fullName = String(body.fullName || "").trim();
      const password = String(body.password || "");
      const role = body.role;
      if (!email.includes("@") || fullName.length < 2 || password.length < 8 || !role || !ADMIN_ROLES.includes(role)) {
        return NextResponse.json({ error: "Valid email, name, password (min 8), and role required." }, { status: 400 });
      }
      const id = `adm_${crypto.randomUUID()}`;
      await sql`
        INSERT INTO admin_users (id, email, full_name, password_hash, active, totp_enabled, created_by)
        VALUES (${id}, ${email}, ${fullName}, ${hashAdminPassword(password)}, TRUE, FALSE, ${auth.user.id})
      `;
      await sql`
        INSERT INTO user_roles (user_id, role, created_by)
        VALUES (${id}, ${role}, ${auth.user.id})
      `;
      await writeAuditLog({
        actorUserId: auth.user.id,
        actorEmail: auth.user.email,
        actorRole: auth.user.role,
        action: "admin_user_create",
        resource: "admin_users",
        entityId: id,
        newValue: { email, fullName, role },
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
      });
      return NextResponse.json({ ok: true, id });
    }

    if (action === "update_admin_role" && body.userId && body.role && ADMIN_ROLES.includes(body.role)) {
      const prev = await sql`SELECT role FROM user_roles WHERE user_id = ${body.userId} LIMIT 1`;
      await sql`UPDATE user_roles SET role = ${body.role} WHERE user_id = ${body.userId}`;
      await writeAuditLog({
        actorUserId: auth.user.id,
        actorEmail: auth.user.email,
        actorRole: auth.user.role,
        action: "admin_role_change",
        resource: "admin_users",
        entityId: body.userId,
        oldValue: { role: prev[0]?.role },
        newValue: { role: body.role },
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "toggle_admin_active" && body.userId) {
      if (body.userId === auth.user.id) {
        return NextResponse.json({ error: "You cannot deactivate your own account." }, { status: 400 });
      }
      await sql`UPDATE admin_users SET active = ${Boolean(body.active)}, updated_at = NOW() WHERE id = ${body.userId}`;
      if (!body.active) {
        await sql`DELETE FROM admin_sessions WHERE user_id = ${body.userId}`;
      }
      await writeAuditLog({
        actorUserId: auth.user.id,
        actorEmail: auth.user.email,
        actorRole: auth.user.role,
        action: body.active ? "admin_user_reactivate" : "admin_user_deactivate",
        resource: "admin_users",
        entityId: body.userId,
        newValue: { active: Boolean(body.active) },
        ipAddress: auth.ip,
        userAgent: auth.userAgent,
      });
      return NextResponse.json({ ok: true });
    }
  }

  // General platform settings
  const auth = await requireAdmin(request, "settings", "update");
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  const sql = getAdminSql();

  if (action === "save_setting" && body.key) {
    const prevRows = await sql`SELECT value FROM admin_settings WHERE key = ${body.key} LIMIT 1`;
    await sql`
      INSERT INTO admin_settings (key, value, updated_by, updated_at)
      VALUES (${body.key}, ${JSON.stringify(body.value)}::jsonb, ${auth.user.email}, NOW())
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = NOW()
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "setting_update",
      resource: "settings",
      entityId: body.key,
      oldValue: prevRows[0]?.value ?? null,
      newValue: body.value,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported settings action." }, { status: 400 });
}
