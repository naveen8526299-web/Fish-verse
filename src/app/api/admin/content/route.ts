import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "content", "view");
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  const sql = getAdminSql();

  const [banners, broadcasts, consentStats] = await Promise.all([
    sql`SELECT * FROM admin_banners ORDER BY sort_order ASC, updated_at DESC`,
    sql`SELECT * FROM admin_broadcasts ORDER BY created_at DESC LIMIT 30`,
    sql`
      SELECT
        COUNT(*) FILTER (WHERE marketing_consent = TRUE AND blocked = FALSE)::int AS consented,
        COUNT(*) FILTER (WHERE marketing_consent = FALSE OR blocked = TRUE)::int AS excluded
      FROM admin_customers
    `,
  ]);

  return NextResponse.json({
    banners,
    broadcasts,
    consentSummary: {
      consented: Number(consentStats[0]?.consented || 0),
      excluded: Number(consentStats[0]?.excluded || 0),
    },
  });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    action?: "save_banner" | "toggle_banner" | "send_broadcast";
    id?: string;
    slot?: string;
    title_en?: string;
    title_ta?: string;
    subtitle_en?: string;
    subtitle_ta?: string;
    image_url?: string;
    cta_url?: string;
    active?: boolean;
    channel?: "push" | "sms" | "whatsapp";
    title?: string;
    body_en?: string;
    body_ta?: string;
    target_area?: string;
    include_unconsented?: boolean;
  };
  const action = body.action || "save_banner";
  const auth = await requireAdmin(request, "content", action === "send_broadcast" ? "create" : "update");
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  const sql = getAdminSql();

  if (action === "save_banner") {
    const id = body.id || `bnr_${crypto.randomUUID()}`;
    await sql`
      INSERT INTO admin_banners (id, slot, title_en, title_ta, subtitle_en, subtitle_ta, image_url, cta_url, active, updated_at)
      VALUES (${id}, ${body.slot || "hero_promo"}, ${body.title_en || ""}, ${body.title_ta || ""}, ${body.subtitle_en || ""}, ${body.subtitle_ta || ""}, ${body.image_url || "/images/vanjaram.webp"}, ${body.cta_url || "/"}, TRUE, NOW())
      ON CONFLICT (id) DO UPDATE SET
        title_en = EXCLUDED.title_en, title_ta = EXCLUDED.title_ta,
        subtitle_en = EXCLUDED.subtitle_en, subtitle_ta = EXCLUDED.subtitle_ta,
        image_url = EXCLUDED.image_url, cta_url = EXCLUDED.cta_url, updated_at = NOW()
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "banner_save",
      resource: "content",
      entityId: id,
      newValue: { title_en: body.title_en, slot: body.slot },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true, id });
  }

  if (action === "toggle_banner" && body.id) {
    await sql`UPDATE admin_banners SET active = ${Boolean(body.active)}, updated_at = NOW() WHERE id = ${body.id}`;
    return NextResponse.json({ ok: true });
  }

  if (action === "send_broadcast") {
    if (body.include_unconsented) {
      return NextResponse.json(
        { error: "Blocked by strict consent policy: marketing broadcasts can ONLY target customers with marketing_consent = true." },
        { status: 403 }
      );
    }

    const area = (body.target_area || "").trim();
    const counts = await sql`
      SELECT
        COUNT(*) FILTER (WHERE marketing_consent = TRUE AND blocked = FALSE AND (${area} = '' OR area = ${area}))::int AS consented,
        COUNT(*) FILTER (WHERE (marketing_consent = FALSE OR blocked = TRUE) AND (${area} = '' OR area = ${area}))::int AS excluded
      FROM admin_customers
    `;
    const consentedCount = Number(counts[0]?.consented || 0);
    const excludedCount = Number(counts[0]?.excluded || 0);

    const id = `bc_${crypto.randomUUID()}`;
    await sql`
      INSERT INTO admin_broadcasts (id, channel, title, body_en, body_ta, target_area, consented_count, excluded_unconsented_count, status, created_by)
      VALUES (${id}, ${body.channel || "whatsapp"}, ${String(body.title || "")}, ${String(body.body_en || "")}, ${body.body_ta || null}, ${area || "All Areas"}, ${consentedCount}, ${excludedCount}, 'queued_preview', ${auth.user.email})
    `;

    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "broadcast_create_consented",
      resource: "content",
      entityId: id,
      newValue: { channel: body.channel, consentedCount, excludedCount, targetArea: area || "All Areas" },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });

    return NextResponse.json({ ok: true, id, consentedCount, excludedCount });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
