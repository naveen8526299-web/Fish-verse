import { NextResponse } from "next/server";
import { getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";
import { ensureLocationsSchema, listPlatformLocations } from "@/lib/locations-db";
import { slugifyLocationPart } from "@/lib/admin-overview-utils";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const scope = url.searchParams.get("scope") || "public";
  const city = url.searchParams.get("city") || undefined;

  if (scope === "admin") {
    const auth = await requireAdmin(request, "settings", "view");
    if (!auth.ok) return auth.response;
    const locations = await listPlatformLocations({ includeDisabled: true, citySlug: city });
    return NextResponse.json({ locations });
  }

  try {
    const locations = await listPlatformLocations({ includeDisabled: false, citySlug: city });
    return NextResponse.json(
      { locations },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } }
    );
  } catch {
    return NextResponse.json({ locations: [] });
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "settings", "create");
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as {
    cityName?: string;
    areaName?: string;
    state?: string;
    pincode?: string;
    deliverySupported?: boolean;
    isPrimaryCity?: boolean;
    sortOrder?: number;
  };
  const cityName = String(body.cityName || "").trim().slice(0, 60);
  const areaName = String(body.areaName || "").trim().slice(0, 60);
  const citySlug = slugifyLocationPart(cityName);
  const areaSlug = slugifyLocationPart(areaName);
  if (!citySlug || !areaSlug) {
    return NextResponse.json({ error: "City and Area names are required." }, { status: 400 });
  }

  const pincode = body.pincode ? String(body.pincode).replace(/\D/g, "").slice(0, 6) : null;
  const id = `loc_${citySlug}_${areaSlug}`;

  await ensureLocationsSchema();
  const sql = getAdminSql();
  await sql`
    INSERT INTO platform_locations (
      id, city_slug, city_name, area_slug, area_name, state, pincode,
      delivery_supported, is_primary_city, enabled, sort_order, updated_at
    ) VALUES (
      ${id}, ${citySlug}, ${cityName}, ${areaSlug}, ${areaName},
      ${String(body.state || "Tamil Nadu").trim().slice(0, 50)},
      ${pincode || null},
      ${body.deliverySupported !== false},
      ${Boolean(body.isPrimaryCity)},
      TRUE,
      ${Math.max(1, Math.min(999, Math.round(Number(body.sortOrder ?? 50))))},
      NOW()
    )
    ON CONFLICT (city_slug, area_slug) DO UPDATE SET
      city_name = EXCLUDED.city_name,
      area_name = EXCLUDED.area_name,
      state = EXCLUDED.state,
      pincode = EXCLUDED.pincode,
      delivery_supported = EXCLUDED.delivery_supported,
      is_primary_city = EXCLUDED.is_primary_city,
      enabled = TRUE,
      sort_order = EXCLUDED.sort_order,
      updated_at = NOW()
  `;

  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "location_upsert",
    resource: "settings",
    entityId: id,
    newValue: { cityName, areaName, state: body.state || "Tamil Nadu", pincode },
    ipAddress: auth.ip,
    userAgent: auth.userAgent,
  });

  return NextResponse.json({ ok: true, id });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin(request, "settings", "update");
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as {
    id?: string;
    enabled?: boolean;
    deliverySupported?: boolean;
    sortOrder?: number;
  };
  if (!body.id) return NextResponse.json({ error: "id is required." }, { status: 400 });

  await ensureLocationsSchema();
  const sql = getAdminSql();
  await sql`
    UPDATE platform_locations
    SET enabled = COALESCE(${typeof body.enabled === "boolean" ? body.enabled : null}, enabled),
        delivery_supported = COALESCE(${typeof body.deliverySupported === "boolean" ? body.deliverySupported : null}, delivery_supported),
        sort_order = COALESCE(${typeof body.sortOrder === "number" ? Math.max(1, Math.min(999, Math.round(body.sortOrder))) : null}, sort_order),
        updated_at = NOW()
    WHERE id = ${body.id}
  `;

  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "location_update",
    resource: "settings",
    entityId: body.id,
    newValue: { enabled: body.enabled, deliverySupported: body.deliverySupported },
    ipAddress: auth.ip,
    userAgent: auth.userAgent,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin(request, "settings", "delete");
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const id = url.searchParams.get("id")?.trim();
  if (!id) return NextResponse.json({ error: "id is required." }, { status: 400 });

  await ensureLocationsSchema();
  const sql = getAdminSql();
  await sql`DELETE FROM platform_locations WHERE id = ${id}`;

  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "location_delete",
    resource: "settings",
    entityId: id,
    ipAddress: auth.ip,
    userAgent: auth.userAgent,
  });

  return NextResponse.json({ ok: true });
}
