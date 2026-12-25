import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ensurePartnerOpsSchema, pushAppNotification } from "@/lib/partner-ops-db";
import { getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";
import { syncMarketplaceIntoAdminOps } from "@/lib/admin-sync";
import { readMarketplace } from "@/lib/marketplace";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "content", "view");
  if (!auth.ok) return auth.response;
  await ensurePartnerOpsSchema();
  await syncMarketplaceIntoAdminOps().catch(() => {});
  const sql = getAdminSql();

  const [messages, reads, shops] = await Promise.all([
    sql`SELECT * FROM admin_messages ORDER BY created_at DESC LIMIT 80`,
    sql`SELECT message_id, COUNT(*)::int AS read_count FROM admin_message_reads GROUP BY message_id`,
    sql`SELECT id, name, owner_phone, area, is_online, sub_status, is_demo FROM admin_ops_shops WHERE is_demo = FALSE ORDER BY name ASC`,
  ]);

  const readMap = new Map(reads.map((r) => [String(r.message_id), Number(r.read_count || 0)]));
  return NextResponse.json({
    messages: messages.map((m) => ({
      ...m,
      read_count: readMap.get(String(m.id)) || 0,
    })),
    shops,
  });
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "content", "create");
  if (!auth.ok) return auth.response;
  await ensurePartnerOpsSchema();
  const sql = getAdminSql();

  const body = (await request.json()) as {
    audience?: "all" | "open_only" | "no_items_only" | "expiring_soon" | "expired_only" | "selected_shops";
    targetShopIds?: string[];
    title?: string;
    body?: string;
    category?: "announcement" | "offer" | "subscription" | "items_reminder" | "complaint";
    priority?: "normal" | "urgent";
    ctaUrl?: string;
    sendPopup?: boolean;
  };

  const title = String(body.title || "").trim();
  const msgBody = String(body.body || "").trim();
  if (!title || !msgBody) {
    return NextResponse.json({ error: "Message title and body are required." }, { status: 400 });
  }

  const mp = await readMarketplace();
  const itemCounts = new Map<string, number>();
  for (const p of mp.products || []) {
    itemCounts.set(p.shopId, (itemCounts.get(p.shopId) || 0) + 1);
  }

  const allShops = await sql`
    SELECT id, name, is_online, sub_status FROM admin_ops_shops WHERE is_demo = FALSE
  `;

  const aud = body.audience || "all";
  let recipients = allShops;
  if (aud === "selected_shops") {
    const sel = new Set(Array.isArray(body.targetShopIds) ? body.targetShopIds : []);
    recipients = allShops.filter((s) => sel.has(String(s.id)));
  } else if (aud === "open_only") {
    recipients = allShops.filter((s) => s.is_online);
  } else if (aud === "no_items_only") {
    recipients = allShops.filter((s) => (itemCounts.get(String(s.id)) || 0) === 0);
  } else if (aud === "expiring_soon") {
    recipients = allShops.filter((s) => s.sub_status === "expiring_soon" || s.sub_status === "trial");
  } else if (aud === "expired_only") {
    recipients = allShops.filter((s) => s.sub_status === "expired" || s.sub_status === "grace_period");
  }

  const targetScope = aud === "all" ? "all" : "selected_shops";
  const targetIds = recipients.map((r) => String(r.id));
  const id = `msg_${crypto.randomUUID()}`;

  await sql`
    INSERT INTO admin_messages (
      id, sender_id, sender_email, target_scope, target_shop_ids,
      title, body, category, priority, cta_url, sent_count
    ) VALUES (
      ${id}, ${auth.user.id}, ${auth.user.email}, ${targetScope},
      ${JSON.stringify(targetIds)}::jsonb, ${title}, ${msgBody},
      ${body.category || "announcement"}, ${body.priority || "normal"},
      ${body.ctaUrl?.trim() || "/partner"}, ${targetIds.length}
    )
  `;

  if (body.sendPopup !== false) {
    await Promise.all(
      targetIds.map((sid) =>
        pushAppNotification({
          recipientRole: "shop_owner",
          shopId: sid,
          title,
          body: msgBody,
          type: body.category === "offer" ? "offer" : body.category === "subscription" ? "subscription" : "message",
          priority: body.priority || "normal",
          actionUrl: body.ctaUrl?.trim() || "/partner",
        })
      )
    );
  }

  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "admin_message_send",
    resource: "content",
    entityId: id,
    newValue: { audience: aud, recipients: targetIds.length, title },
    ipAddress: auth.ip,
    userAgent: auth.userAgent,
  });

  return NextResponse.json({ ok: true, id, sentCount: targetIds.length });
}
