import { NextResponse } from "next/server";
import { getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";
import {
  ensureGrowthSchema,
  LEAD_STAGES,
  makeLeadId,
  normalizeIndianPhone10,
  SALES_TEMPLATES,
  TAMIL_NADU_EXPANSION_CITIES,
  type LeadStage,
} from "@/lib/growth-db";
import { readMarketplace } from "@/lib/marketplace";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "shops", "view");
  if (!auth.ok) return auth.response;

  await ensureGrowthSchema();
  const sql = getAdminSql();
  const [leads, market] = await Promise.all([
    sql`
      SELECT id, shop_name, owner_name, phone_10, category, city, area, source,
             assigned_rep, stage, follow_up_date::text, notes, created_by, created_at, updated_at
      FROM shop_acquisition_leads
      ORDER BY updated_at DESC
      LIMIT 300
    `,
    readMarketplace().catch(() => null),
  ]);

  const realShops = (market?.shops || []).filter((s) => !s.isDemo);
  const cityMetrics = TAMIL_NADU_EXPANSION_CITIES.map((c) => {
    const matching = realShops.filter((s) =>
      `${s.address || ""} ${s.area || ""}`.toLowerCase().includes(c.slug)
    );
    const active = matching.filter((s) => s.status === "active").length;
    const isCoimbatore = c.slug === "coimbatore";
    // Real existing shops default to Coimbatore if address omits the city token
    const fallbackCoimbatore = isCoimbatore
      ? realShops.filter((s) => s.status === "active").length
      : active;
    return {
      ...c,
      registeredShops: isCoimbatore ? realShops.length : matching.length,
      activeShops: Math.max(active, fallbackCoimbatore),
      readiness:
        Math.max(active, fallbackCoimbatore) > 0 && c.launchStatus === "active"
          ? "live"
          : "supply_needed",
    };
  });

  const stageCounts: Record<string, number> = {};
  for (const s of LEAD_STAGES) stageCounts[s] = 0;
  for (const row of leads as Array<{ stage?: string }>) {
    const st = String(row.stage || "new_lead");
    stageCounts[st] = (stageCounts[st] || 0) + 1;
  }

  return NextResponse.json(
    { leads, stageCounts, cityMetrics, templates: SALES_TEMPLATES },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "shops", "create");
  if (!auth.ok) return auth.response;

  await ensureGrowthSchema();
  const sql = getAdminSql();
  const body = (await request.json()) as {
    action?: "create" | "update_stage" | "delete";
    id?: string;
    shopName?: string;
    ownerName?: string;
    phone?: string;
    category?: string;
    city?: string;
    area?: string;
    source?: string;
    assignedRep?: string;
    stage?: string;
    followUpDate?: string | null;
    notes?: string;
  };

  if (body.action === "update_stage" && body.id) {
    const nextStage = (LEAD_STAGES as readonly string[]).includes(String(body.stage))
      ? (String(body.stage) as LeadStage)
      : "contacted";
    await sql`
      UPDATE shop_acquisition_leads
      SET stage = ${nextStage},
          notes = COALESCE(${typeof body.notes === "string" ? body.notes.slice(0, 1000) : null}, notes),
          follow_up_date = ${body.followUpDate || null},
          assigned_rep = COALESCE(${typeof body.assignedRep === "string" ? body.assignedRep.slice(0, 120) : null}, assigned_rep),
          updated_at = NOW()
      WHERE id = ${body.id}
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "growth_lead_update",
      resource: "shops",
      entityId: body.id,
      newValue: { stage: nextStage },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "delete" && body.id) {
    await sql`DELETE FROM shop_acquisition_leads WHERE id = ${body.id}`;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "growth_lead_delete",
      resource: "shops",
      entityId: body.id,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true });
  }

  const shopName = String(body.shopName || "").trim().slice(0, 140);
  const phone10 = normalizeIndianPhone10(String(body.phone || ""));
  if (shopName.length < 2) {
    return NextResponse.json({ error: "Enter a valid shop name." }, { status: 400 });
  }
  if (!phone10) {
    return NextResponse.json({ error: "Enter a valid 10-digit Indian mobile number." }, { status: 400 });
  }

  const existing = (await sql`
    SELECT id, shop_name FROM shop_acquisition_leads WHERE phone_10 = ${phone10} LIMIT 1
  `) as Array<{ id: string; shop_name: string }>;
  if (existing.length > 0) {
    return NextResponse.json(
      { error: `Duplicate lead detected for this mobile number (${existing[0].shop_name}).` },
      { status: 409 }
    );
  }

  const id = makeLeadId();
  const stage = (LEAD_STAGES as readonly string[]).includes(String(body.stage))
    ? String(body.stage)
    : "new_lead";

  await sql`
    INSERT INTO shop_acquisition_leads (
      id, shop_name, owner_name, phone_10, category, city, area, source,
      assigned_rep, stage, follow_up_date, notes, created_by
    ) VALUES (
      ${id},
      ${shopName},
      ${String(body.ownerName || "").trim().slice(0, 120)},
      ${phone10},
      ${String(body.category || "fish").trim().slice(0, 40)},
      ${String(body.city || "Coimbatore").trim().slice(0, 60)},
      ${String(body.area || "").trim().slice(0, 80)},
      ${String(body.source || "field_visit").trim().slice(0, 60)},
      ${String(body.assignedRep || auth.user.fullName || "").trim().slice(0, 120)},
      ${stage},
      ${body.followUpDate || null},
      ${String(body.notes || "").trim().slice(0, 1000)},
      ${auth.user.email}
    )
  `;

  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "growth_lead_create",
    resource: "shops",
    entityId: id,
    newValue: { shopName, phone10, city: body.city || "Coimbatore", stage },
    ipAddress: auth.ip,
    userAgent: auth.userAgent,
  });

  return NextResponse.json({ ok: true, id });
}
