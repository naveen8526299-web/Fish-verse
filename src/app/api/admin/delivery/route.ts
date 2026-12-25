import { NextResponse } from "next/server";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";
import { syncMarketplaceIntoAdminOps } from "@/lib/admin-sync";
import { mutateMarketplace } from "@/lib/marketplace";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "delivery", "view");
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  await syncMarketplaceIntoAdminOps().catch(() => {});
  const sql = getAdminSql();

  const url = new URL(request.url);
  const includeDemo = url.searchParams.get("includeDemo") === "true";

  const [zones, activeDeliveries] = await Promise.all([
    sql`SELECT * FROM admin_delivery_zones WHERE (${includeDemo} OR is_demo = FALSE) ORDER BY shop_name ASC`,
    sql`SELECT * FROM admin_active_deliveries WHERE (${includeDemo} OR is_demo = FALSE) ORDER BY updated_at DESC`,
  ]);
  return NextResponse.json({ zones, activeDeliveries });
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "delivery", "update");
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  const sql = getAdminSql();

  const body = (await request.json()) as {
    action?: "update_zone" | "assign_rider";
    zoneId?: string;
    radiusKm?: number;
    baseFeeInr?: number;
    perKmFeeInr?: number;
    freeAboveInr?: number;
    ownRiderName?: string;
    ownRiderPhone?: string;
    fallbackProvider?: string;
    deliveryId?: string;
    riderName?: string;
    riderPhone?: string;
    provider?: string;
  };

  if (body.action === "update_zone" && body.zoneId) {
    const zRows = await sql`SELECT shop_id, is_demo FROM admin_delivery_zones WHERE id = ${body.zoneId} LIMIT 1`;
    await sql`
      UPDATE admin_delivery_zones
      SET radius_km = ${Number(body.radiusKm || 6)},
          base_fee_inr = ${Number(body.baseFeeInr || 30)},
          per_km_fee_inr = ${Number(body.perKmFeeInr || 8)},
          free_above_inr = ${Number(body.freeAboveInr || 799)},
          own_rider_name = COALESCE(${body.ownRiderName ?? null}, own_rider_name),
          own_rider_phone = COALESCE(${body.ownRiderPhone ?? null}, own_rider_phone),
          fallback_provider = COALESCE(${body.fallbackProvider ?? null}, fallback_provider)
      WHERE id = ${body.zoneId}
    `;
    if (zRows[0]?.shop_id && !zRows[0].is_demo) {
      const sid = String(zRows[0].shop_id);
      await mutateMarketplace((latest) => ({
        ...latest,
        shops: latest.shops.map((s) =>
          s.id !== sid
            ? s
            : {
                ...s,
                maxDeliveryRadiusKm: Number(body.radiusKm || s.maxDeliveryRadiusKm),
                deliveryBaseFee: Number(body.baseFeeInr ?? s.deliveryBaseFee),
                deliveryPerKmFee: Number(body.perKmFeeInr ?? s.deliveryPerKmFee),
                freeDeliveryMinBill: Number(body.freeAboveInr ?? s.freeDeliveryMinBill),
              }
        ),
      })).catch(() => {});
    }
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "delivery_zone_update",
      resource: "delivery",
      entityId: body.zoneId,
      newValue: body,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
  } else if (body.action === "assign_rider" && body.deliveryId) {
    await sql`
      UPDATE admin_active_deliveries
      SET rider_name = ${body.riderName || "Assigned Rider"},
          rider_phone = ${body.riderPhone || ""},
          provider = ${body.provider || "OWN_RIDER"},
          status = 'rider_assigned',
          updated_at = NOW()
      WHERE id = ${body.deliveryId}
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "delivery_assign_rider",
      resource: "delivery",
      entityId: body.deliveryId,
      newValue: { riderName: body.riderName, provider: body.provider },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
  }
  return NextResponse.json({ ok: true });
}
