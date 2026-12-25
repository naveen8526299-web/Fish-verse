import { NextResponse } from "next/server";
import { ensureCommerceV3Schema, getEffectiveFeatureFlags } from "@/lib/commerce-v3-db";
import { getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";

export async function GET(request: Request) {
  try {
    await ensureCommerceV3Schema();
    const sql = getAdminSql();
    const url = new URL(request.url);
    const shopId = url.searchParams.get("shopId")?.trim() || null;
    const includeDetails = url.searchParams.get("details") === "1";

    const flagsMap = await getEffectiveFeatureFlags(shopId);

    if (includeDetails) {
      const auth = await requireAdmin(request, "settings", "view");
      if (!auth.ok) return auth.response;
      const rows = await sql`
        SELECT key, label, enabled_global, description, updated_at, updated_by
        FROM app_feature_flags
        ORDER BY enabled_global DESC, key ASC
      `;
      const overrides = await sql`
        SELECT shop_id, flag_key, enabled, updated_at
        FROM shop_feature_overrides
        ORDER BY updated_at DESC LIMIT 200
      `;
      return NextResponse.json({ flags: flagsMap, rows, overrides });
    }

    return NextResponse.json(
      { flags: flagsMap },
      { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } }
    );
  } catch {
    return NextResponse.json({ error: "Could not load feature flags." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "settings", "update");
  if (!auth.ok) return auth.response;

  await ensureCommerceV3Schema();
  const sql = getAdminSql();

  const body = (await request.json()) as {
    action?: "toggle_global" | "set_shop_override" | "remove_shop_override";
    key?: string;
    enabled?: boolean;
    shopId?: string;
  };

  const key = String(body.key || "").trim();
  if (!key) {
    return NextResponse.json({ error: "Feature flag key is required." }, { status: 400 });
  }

  if (body.action === "toggle_global") {
    const enabled = Boolean(body.enabled);
    await sql`
      UPDATE app_feature_flags
      SET enabled_global = ${enabled}, updated_at = NOW(), updated_by = ${auth.user.email}
      WHERE key = ${key}
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "feature_flag_toggle",
      resource: "settings",
      entityId: key,
      newValue: { enabled_global: enabled },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true, key, enabled });
  }

  if (body.action === "set_shop_override" && body.shopId) {
    const enabled = Boolean(body.enabled);
    await sql`
      INSERT INTO shop_feature_overrides (shop_id, flag_key, enabled, updated_at)
      VALUES (${body.shopId}, ${key}, ${enabled}, NOW())
      ON CONFLICT (shop_id, flag_key) DO UPDATE SET enabled = EXCLUDED.enabled, updated_at = NOW()
    `;
    return NextResponse.json({ ok: true });
  }

  if (body.action === "remove_shop_override" && body.shopId) {
    await sql`
      DELETE FROM shop_feature_overrides WHERE shop_id = ${body.shopId} AND flag_key = ${key}
    `;
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported feature flag action." }, { status: 400 });
}
