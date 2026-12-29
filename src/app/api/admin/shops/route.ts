import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";
import { hashPassword, mutateMarketplace, readMarketplace } from "@/lib/marketplace";
import { hasValidCoords } from "@/lib/marketplace-types";
import { validateStrongPassword } from "@/lib/security";
import { computeShopAvailability } from "@/lib/shop-availability";

function generateStrongTempPassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*";
  const all = upper + lower + digits + symbols;
  const pick = (pool: string) => pool[crypto.randomInt(0, pool.length)];
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  for (let i = 0; i < 10; i++) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join("");
}

function enrichShopWithMarketplace(
  row: Record<string, unknown>,
  mp: Awaited<ReturnType<typeof readMarketplace>>
) {
  const shopId = String(row.id || "");
  const mpShop = mp.shops.find((s) => s.id === shopId);
  const owner =
    mp.owners.find((o) => o.shopId === shopId && (o.role === "OWNER" || !o.role)) ||
    mp.owners.find((o) => o.shopId === shopId);
  const productCount = mp.products.filter((p) => p.shopId === shopId).length;
  const validLoc = hasValidCoords(row.lat, row.lng) || hasValidCoords(mpShop?.lat, mpShop?.lng);
  const lat = hasValidCoords(row.lat, row.lng)
    ? Number(row.lat)
    : hasValidCoords(mpShop?.lat, mpShop?.lng)
    ? Number(mpShop?.lat)
    : null;
  const lng = hasValidCoords(row.lat, row.lng)
    ? Number(row.lng)
    : hasValidCoords(mpShop?.lat, mpShop?.lng)
    ? Number(mpShop?.lng)
    : null;
  return {
    ...row,
    owner_account_id: owner?.id || null,
    owner_email: owner?.email || null,
    owner_password_set: Boolean(owner?.passwordHash),
    owner_password_updated_at: owner?.passwordUpdatedAt || null,
    product_count: productCount,
    has_valid_location: validLoc,
    maps_url:
      mpShop?.mapsUrl ||
      (lat !== null && lng !== null ? `https://www.google.com/maps?q=${lat},${lng}` : null),
    shop_categories: mpShop?.shopCategories || ["fish"],
    fssai_number: row.fssai_number || mpShop?.fssaiNumber || "",
    customer_care_phone: mpShop?.customerCarePhone || row.owner_phone || "",
    created_at_mp: row.created_at || null,
  };
}

async function syncRealShopsIntoOps() {
  const sql = getAdminSql();
  const mp = await readMarketplace();
  for (const s of mp.shops.filter((sh) => !sh.isDemo)) {
    const status =
      s.status === "rejected"
        ? "rejected"
        : s.status === "suspended"
        ? "suspended"
        : s.status === "pending"
        ? "pending"
        : "active";
    const valid = hasValidCoords(s.lat, s.lng);
    await sql`
      INSERT INTO admin_ops_shops (
        id, slug, name, owner_name, owner_phone, area, city, pincode, address,
        lat, lng, status, subscription_status, rating, fssai_number, is_demo, is_online
      ) VALUES (
        ${s.id}, ${s.slug}, ${s.name}, ${s.name}, ${s.phone || ""},
        ${s.area || ""}, ${s.city || ""}, ${s.pincode || ""},
        ${s.address || ""}, ${valid ? Number(s.lat) : null}, ${valid ? Number(s.lng) : null},
        ${status}, 'trialing', ${Number(s.rating || 0)}, ${s.fssaiNumber || ""},
        FALSE, ${Boolean(s.isOpen)}
      )
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        owner_phone = EXCLUDED.owner_phone,
        area = EXCLUDED.area,
        city = EXCLUDED.city,
        pincode = EXCLUDED.pincode,
        address = EXCLUDED.address,
        lat = EXCLUDED.lat,
        lng = EXCLUDED.lng,
        status = EXCLUDED.status,
        is_online = EXCLUDED.is_online,
        is_demo = FALSE,
        updated_at = NOW()
    `;
  }
}

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "shops", "view");
  if (!auth.ok) return auth.response;

  await ensureAdminSchema();
  await syncRealShopsIntoOps().catch(() => {});
  const sql = getAdminSql();

  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  const mp = await readMarketplace();

  if (id) {
    const rows = await sql`SELECT * FROM admin_ops_shops WHERE id = ${id} LIMIT 1`;
    if (rows.length === 0) return NextResponse.json({ error: "Shop not found." }, { status: 404 });
    return NextResponse.json(
      { shop: enrichShopWithMarketplace(rows[0] as Record<string, unknown>, mp) },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const search = (url.searchParams.get("search") || "").trim().toLowerCase();
  const status = url.searchParams.get("status") || "all";
  const includeDemo = url.searchParams.get("includeDemo") === "true";
  const sortBy = url.searchParams.get("sortBy") || "created_at";
  const sortDir = url.searchParams.get("sortDir") === "asc" ? "ASC" : "DESC";
  const page = Math.max(1, Number(url.searchParams.get("page") || 1));
  const limit = Math.max(1, Math.min(100, Number(url.searchParams.get("limit") || 20)));
  const offset = (page - 1) * limit;

  const pattern = `%${search}%`;
  const rows = await sql`
    SELECT * FROM admin_ops_shops
    WHERE (${includeDemo} OR is_demo = FALSE)
      AND (${status} = 'all' OR status = ${status})
      AND (${search} = '' OR LOWER(name) LIKE ${pattern} OR LOWER(area) LIKE ${pattern} OR pincode LIKE ${pattern})
    ORDER BY
      CASE WHEN ${sortBy} = 'name' AND ${sortDir} = 'ASC' THEN name END ASC,
      CASE WHEN ${sortBy} = 'name' AND ${sortDir} = 'DESC' THEN name END DESC,
      CASE WHEN ${sortBy} = 'revenue_inr' AND ${sortDir} = 'ASC' THEN revenue_inr END ASC,
      CASE WHEN ${sortBy} = 'revenue_inr' AND ${sortDir} = 'DESC' THEN revenue_inr END DESC,
      CASE WHEN ${sortBy} = 'rating' AND ${sortDir} = 'ASC' THEN rating END ASC,
      CASE WHEN ${sortBy} = 'rating' AND ${sortDir} = 'DESC' THEN rating END DESC,
      created_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `;
  const countRows = await sql`
    SELECT COUNT(*)::int AS total FROM admin_ops_shops
    WHERE (${includeDemo} OR is_demo = FALSE)
      AND (${status} = 'all' OR status = ${status})
      AND (${search} = '' OR LOWER(name) LIKE ${pattern} OR LOWER(area) LIKE ${pattern} OR pincode LIKE ${pattern})
  `;
  const pendingRows = await sql`
    SELECT COUNT(*)::int AS pending FROM admin_ops_shops
    WHERE is_demo = FALSE AND status IN ('pending', 'info_requested')
  `;

  return NextResponse.json(
    {
      items: rows.map((r) => enrichShopWithMarketplace(r as Record<string, unknown>, mp)),
      total: Number(countRows[0]?.total || 0),
      pendingCount: Number(pendingRows[0]?.pending || 0),
      page,
      limit,
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "shops", "update");
  if (!auth.ok) return auth.response;

  await ensureAdminSchema();
  const sql = getAdminSql();

  const body = (await request.json()) as {
    shopId?: string;
    action?: "approve" | "reject" | "request_info" | "suspend" | "reactivate" | "add_note" | "pause" | "mark_demo" | "mark_real" | "update_location" | "reset_owner_password";
    reason?: string;
    note?: string;
    newPassword?: string;
    generateTemp?: boolean;
    lat?: number;
    lng?: number;
    address?: string;
    area?: string;
    landmark?: string;
    city?: string;
    pincode?: string;
    mapsUrl?: string;
  };

  const shopId = String(body.shopId || "").trim();
  const action = body.action;
  const reason = String(body.reason || "").trim();

  if (!shopId || !action) {
    return NextResponse.json({ error: "shopId and action are required." }, { status: 400 });
  }

  const prevRows = await sql`SELECT * FROM admin_ops_shops WHERE id = ${shopId} LIMIT 1`;
  const prev = prevRows[0] || null;
  if (!prev) return NextResponse.json({ error: "Shop not found." }, { status: 404 });

  if (action === "reset_owner_password") {
    const useTemp = Boolean(body.generateTemp);
    const chosenPassword = useTemp
      ? generateStrongTempPassword()
      : String(body.newPassword || "");
    const pwCheck = validateStrongPassword(chosenPassword);
    if (!pwCheck.ok) {
      return NextResponse.json({ error: pwCheck.error }, { status: 400 });
    }
    const newHash = hashPassword(chosenPassword);
    const nowIso = new Date().toISOString();
    let updatedEmail: string | null = null;
    await mutateMarketplace((latest) => {
      const targetIdx = latest.owners.findIndex(
        (o) => o.shopId === shopId && (o.role === "OWNER" || !o.role)
      );
      const fallbackIdx =
        targetIdx >= 0 ? targetIdx : latest.owners.findIndex((o) => o.shopId === shopId);
      if (fallbackIdx < 0) return latest;
      updatedEmail = latest.owners[fallbackIdx].email;
      return {
        ...latest,
        owners: latest.owners.map((o, idx) =>
          idx === fallbackIdx
            ? { ...o, passwordHash: newHash, passwordUpdatedAt: nowIso }
            : o
        ),
      };
    });
    if (!updatedEmail) {
      return NextResponse.json(
        { error: "No shop owner login account found for this shop." },
        { status: 404 }
      );
    }
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "shop_owner_password_reset",
      resource: "shops",
      entityId: shopId,
      newValue: {
        ownerEmail: updatedEmail,
        mode: useTemp ? "generated_temp" : "admin_set",
        resetAt: nowIso,
      },
      reason: reason || "Super Admin reset shop owner password",
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json(
      {
        ok: true,
        ownerEmail: updatedEmail,
        passwordUpdatedAt: nowIso,
        ...(useTemp ? { tempPassword: chosenPassword } : {}),
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  }

  if (action === "update_location") {
    if (!hasValidCoords(body.lat, body.lng)) {
      return NextResponse.json(
        { error: "Valid shop latitude and longitude are required." },
        { status: 400 }
      );
    }
    const nextLat = Number(Number(body.lat).toFixed(6));
    const nextLng = Number(Number(body.lng).toFixed(6));
    const nextAddress = String(body.address ?? prev.address ?? "").trim();
    const nextArea = String(body.area ?? prev.area ?? "").trim();
    const nextLandmark = String(body.landmark ?? "").trim();
    const nextCity = String(body.city ?? prev.city ?? "").trim();
    const nextPincode = String(body.pincode ?? prev.pincode ?? "").replace(/\D/g, "").slice(0, 6);
    const nextMapsUrl =
      String(body.mapsUrl || "").trim() || `https://www.google.com/maps?q=${nextLat},${nextLng}`;

    await sql`
      UPDATE admin_ops_shops
      SET address = ${nextAddress},
          area = ${nextArea},
          city = ${nextCity},
          pincode = ${nextPincode},
          lat = ${nextLat},
          lng = ${nextLng},
          updated_at = NOW()
      WHERE id = ${shopId}
    `;

    await mutateMarketplace((latest) => ({
      ...latest,
      shops: latest.shops.map((s) =>
        s.id !== shopId
          ? s
          : {
              ...s,
              address: nextAddress || s.address,
              area: nextArea || s.area,
              landmark: nextLandmark || s.landmark,
              city: nextCity || s.city,
              pincode: nextPincode || s.pincode,
              lat: nextLat,
              lng: nextLng,
              mapsUrl: nextMapsUrl,
            }
      ),
    })).catch(() => {});

    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "shop_update_location",
      resource: "shops",
      entityId: shopId,
      oldValue: { lat: prev.lat, lng: prev.lng, area: prev.area, pincode: prev.pincode },
      newValue: { lat: nextLat, lng: nextLng, area: nextArea, pincode: nextPincode },
      reason: reason || "Admin updated shop pin & address",
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });

    const updated = await sql`SELECT * FROM admin_ops_shops WHERE id = ${shopId} LIMIT 1`;
    return NextResponse.json({ ok: true, shop: updated[0] });
  }

  if (action === "add_note") {
    const noteText = String(body.note || reason).trim();
    if (!noteText) return NextResponse.json({ error: "Note text required." }, { status: 400 });
    const nextNotes = [
      { at: new Date().toISOString(), by: auth.user.email, text: noteText },
      ...(Array.isArray(prev.notes) ? prev.notes : []),
    ];
    await sql`UPDATE admin_ops_shops SET notes = ${JSON.stringify(nextNotes)}::jsonb, updated_at = NOW() WHERE id = ${shopId}`;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "shop_add_note",
      resource: "shops",
      entityId: shopId,
      newValue: { note: noteText },
      reason: noteText,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    const updated = await sql`SELECT * FROM admin_ops_shops WHERE id = ${shopId} LIMIT 1`;
    return NextResponse.json({ ok: true, shop: updated[0] });
  }

  let nextStatus = String(prev.status);
  let nextDemo = Boolean(prev.is_demo);
  if (action === "approve" || action === "reactivate") nextStatus = "active";
  else if (action === "reject") nextStatus = "rejected";
  else if (action === "suspend") nextStatus = "suspended";
  else if (action === "request_info") nextStatus = "info_requested";
  else if (action === "pause") nextStatus = "pending";
  else if (action === "mark_demo") nextDemo = true;
  else if (action === "mark_real") nextDemo = false;

  const nextNotes = reason
    ? [{ at: new Date().toISOString(), by: auth.user.email, text: `[${action.toUpperCase()}] ${reason}` }, ...(Array.isArray(prev.notes) ? prev.notes : [])]
    : prev.notes;

  await sql`
    UPDATE admin_ops_shops
    SET status = ${nextStatus},
        is_demo = ${nextDemo},
        is_online = ${nextStatus === "active" ? true : false},
        notes = ${JSON.stringify(nextNotes)}::jsonb,
        updated_at = NOW()
    WHERE id = ${shopId}
  `;

  // Always sync status AND isDemo flag (both true & false) back to live marketplace state
  await mutateMarketplace((latest) => ({
    ...latest,
    shops: latest.shops.map((s) => {
      if (s.id !== shopId) return s;
      const mappedStatus: "active" | "pending" | "suspended" | "rejected" =
        nextStatus === "active"
          ? "active"
          : nextStatus === "rejected"
          ? "rejected"
          : nextStatus === "suspended"
          ? "suspended"
          : "pending";
      const nextIsOpen =
        mappedStatus === "active" && !nextDemo
          ? computeShopAvailability({ ...s, status: "active" }, new Date()).isOpen
          : false;
      return {
        ...s,
        status: mappedStatus,
        isVerified: mappedStatus === "active" && !nextDemo,
        isOpen: nextIsOpen,
        isDemo: nextDemo,
      };
    }),
  })).catch(() => {});

  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: `shop_${action}`,
    resource: "shops",
    entityId: shopId,
    oldValue: { status: prev.status, is_demo: prev.is_demo },
    newValue: { status: nextStatus, is_demo: nextDemo },
    reason: reason || null,
    ipAddress: auth.ip,
    userAgent: auth.userAgent,
  });

  const updated = await sql`SELECT * FROM admin_ops_shops WHERE id = ${shopId} LIMIT 1`;
  return NextResponse.json({ ok: true, shop: updated[0] });
}
