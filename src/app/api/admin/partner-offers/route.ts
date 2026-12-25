import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ensurePartnerOpsSchema, pushAppNotification } from "@/lib/partner-ops-db";
import { getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "offers", "view");
  if (!auth.ok) return auth.response;
  await ensurePartnerOpsSchema();
  const sql = getAdminSql();

  const [offers, shops] = await Promise.all([
    sql`SELECT * FROM partner_offers ORDER BY is_active DESC, created_at DESC`,
    sql`SELECT id, name, area, sub_status, is_demo FROM admin_ops_shops WHERE is_demo = FALSE ORDER BY name ASC`,
  ]);

  return NextResponse.json({ offers, shops });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    action?: "create" | "update" | "toggle" | "delete";
    id?: string;
    title?: string;
    message?: string;
    badgeText?: string;
    originalPrice?: number | null;
    offerPrice?: number | null;
    discountLabel?: string;
    ctaLabel?: string;
    ctaUrl?: string;
    bannerTheme?: "gold" | "emerald" | "ocean" | "urgent";
    targetScope?: "all" | "expired_only" | "trial_only" | "no_items_only" | "selected_shops";
    targetShopIds?: string[];
    validFrom?: string;
    validUntil?: string;
    isActive?: boolean;
    isDismissible?: boolean;
    notifyNow?: boolean;
  };

  const action = body.action || "create";
  const auth = await requireAdmin(
    request,
    "offers",
    action === "delete" ? "delete" : action === "create" ? "create" : "update"
  );
  if (!auth.ok) return auth.response;
  await ensurePartnerOpsSchema();
  const sql = getAdminSql();

  if (action === "create") {
    const id = `pofr_${crypto.randomUUID()}`;
    const title = String(body.title || "").trim();
    const message = String(body.message || "").trim();
    if (!title || !message) {
      return NextResponse.json({ error: "Offer title and message are required." }, { status: 400 });
    }
    const targetShopIds = Array.isArray(body.targetShopIds) ? body.targetShopIds : [];
    const targetScope = body.targetScope || "all";
    const validFrom = body.validFrom || new Date().toISOString();
    const validUntil = body.validUntil || new Date(Date.now() + 7 * 86_400_000).toISOString();

    await sql`
      INSERT INTO partner_offers (
        id, title, message, badge_text, original_price, offer_price, discount_label,
        cta_label, cta_url, banner_theme, target_scope, target_shop_ids,
        valid_from, valid_until, is_active, is_dismissible
      ) VALUES (
        ${id}, ${title}, ${message}, ${body.badgeText?.trim() || "SPECIAL OFFER"},
        ${body.originalPrice ?? null}, ${body.offerPrice ?? null}, ${body.discountLabel?.trim() || null},
        ${body.ctaLabel?.trim() || "Claim Offer"}, ${body.ctaUrl?.trim() || "/partner"},
        ${body.bannerTheme || "gold"}, ${targetScope}, ${JSON.stringify(targetShopIds)}::jsonb,
        ${validFrom}::timestamptz, ${validUntil}::timestamptz,
        ${body.isActive !== false}, ${body.isDismissible !== false}
      )
    `;

    // Push urgent notification to targeted shop owners
    if (body.notifyNow !== false) {
      const targetShops = await sql`
        SELECT id, sub_status FROM admin_ops_shops WHERE is_demo = FALSE
      `;
      const recipients = targetShops.filter((s) => {
        if (targetScope === "all") return true;
        if (targetScope === "expired_only") return s.sub_status === "expired" || s.sub_status === "grace_period";
        if (targetScope === "trial_only") return s.sub_status === "trial" || s.sub_status === "expiring_soon";
        if (targetScope === "selected_shops") return targetShopIds.includes(String(s.id));
        return true;
      });
      await Promise.all(
        recipients.map((s) =>
          pushAppNotification({
            recipientRole: "shop_owner",
            shopId: String(s.id),
            title: `🎁 ${title}`,
            body: message,
            type: "offer",
            priority: "urgent",
            actionUrl: "/partner",
          })
        )
      );
    }

    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "partner_offer_create",
      resource: "offers",
      entityId: id,
      newValue: { title, targetScope, validUntil },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true, id });
  }

  if (action === "toggle" && body.id) {
    await sql`UPDATE partner_offers SET is_active = ${Boolean(body.isActive)} WHERE id = ${body.id}`;
    return NextResponse.json({ ok: true });
  }

  if (action === "delete" && body.id) {
    await sql`DELETE FROM partner_offers WHERE id = ${body.id}`;
    return NextResponse.json({ ok: true });
  }

  if (action === "update" && body.id) {
    await sql`
      UPDATE partner_offers
      SET title = COALESCE(${body.title?.trim() || null}, title),
          message = COALESCE(${body.message?.trim() || null}, message),
          badge_text = COALESCE(${body.badgeText?.trim() || null}, badge_text),
          original_price = ${body.originalPrice ?? null},
          offer_price = ${body.offerPrice ?? null},
          discount_label = ${body.discountLabel?.trim() || null},
          cta_label = COALESCE(${body.ctaLabel?.trim() || null}, cta_label),
          banner_theme = COALESCE(${body.bannerTheme || null}, banner_theme),
          target_scope = COALESCE(${body.targetScope || null}, target_scope),
          target_shop_ids = ${body.targetShopIds ? JSON.stringify(body.targetShopIds) : JSON.stringify([])}::jsonb,
          valid_until = COALESCE(${body.validUntil || null}::timestamptz, valid_until),
          is_dismissible = COALESCE(${body.isDismissible ?? null}, is_dismissible),
          is_active = COALESCE(${body.isActive ?? null}, is_active)
      WHERE id = ${body.id}
    `;
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Invalid partner offer action." }, { status: 400 });
}
