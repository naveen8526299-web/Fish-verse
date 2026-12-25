import { NextResponse } from "next/server";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";
import { syncMarketplaceIntoAdminOps } from "@/lib/admin-sync";
import { hasPerm, maskPhoneNumber, maskStreetAddress } from "@/lib/admin-types";

function formatCustomer(c: Record<string, unknown>, reveal: boolean) {
  return {
    ...c,
    phone_display: reveal
      ? `+91${String(c.phone_10 || "")}`
      : maskPhoneNumber(String(c.phone_10 || "")),
    phone_10: reveal ? c.phone_10 : undefined,
    street_address: reveal
      ? String(c.street_address || "")
      : maskStreetAddress(String(c.street_address || ""), String(c.area || ""), String(c.pincode || "")),
    pii_masked: !reveal,
  };
}

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "customers", "view");
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  await syncMarketplaceIntoAdminOps().catch(() => {});
  const sql = getAdminSql();
  const url = new URL(request.url);
  const search = (url.searchParams.get("search") || "").trim().toLowerCase();
  const includeDemo = url.searchParams.get("includeDemo") !== "false";
  const deleteOnly = url.searchParams.get("deleteOnly") === "true";
  const page = Math.max(1, Number(url.searchParams.get("page") || 1));
  const limit = Math.max(1, Math.min(100, Number(url.searchParams.get("limit") || 20)));
  const offset = (page - 1) * limit;
  const pattern = `%${search}%`;

  const rows = await sql`
    SELECT * FROM admin_customers
    WHERE (${includeDemo} OR is_demo = FALSE)
      AND (${!deleteOnly} OR delete_requested = TRUE)
      AND (${search} = '' OR LOWER(full_name) LIKE ${pattern} OR phone_10 LIKE ${pattern} OR LOWER(area) LIKE ${pattern})
    ORDER BY created_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `;
  const countRows = await sql`
    SELECT COUNT(*)::int AS total FROM admin_customers
    WHERE (${includeDemo} OR is_demo = FALSE)
      AND (${!deleteOnly} OR delete_requested = TRUE)
      AND (${search} = '' OR LOWER(full_name) LIKE ${pattern} OR phone_10 LIKE ${pattern} OR LOWER(area) LIKE ${pattern})
  `;

  return NextResponse.json({
    items: rows.map((r) => formatCustomer(r, false)),
    total: Number(countRows[0]?.total || 0),
    page,
    limit,
    canUnmask: hasPerm(auth.user.permissions, "customers", "unmask_pii"),
  });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    customerId?: string;
    action?: "reveal_pii" | "block" | "unblock" | "approve_delete" | "reject_delete";
    reason?: string;
  };

  const customerId = String(body.customerId || "").trim();
  if (!customerId || !body.action) {
    return NextResponse.json({ error: "customerId and action required." }, { status: 400 });
  }

  if (body.action === "reveal_pii") {
    const auth = await requireAdmin(request, "customers", "unmask_pii");
    if (!auth.ok) return auth.response;
    await ensureAdminSchema();
    const sql = getAdminSql();
    const rows = await sql`SELECT * FROM admin_customers WHERE id = ${customerId} LIMIT 1`;
    if (rows.length === 0) return NextResponse.json({ error: "Customer not found." }, { status: 404 });
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "pii_reveal_customer",
      resource: "customers",
      entityId: customerId,
      reason: "Explicit Reveal Contact action",
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true, customer: formatCustomer(rows[0], true) });
  }

  const auth = await requireAdmin(request, "customers", "update");
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  await syncMarketplaceIntoAdminOps().catch(() => {});
  const sql = getAdminSql();
  const rows = await sql`SELECT * FROM admin_customers WHERE id = ${customerId} LIMIT 1`;
  if (rows.length === 0) return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  const prev = rows[0];
  const reason = String(body.reason || "").trim();

  if (body.action === "block") {
    await sql`UPDATE admin_customers SET blocked = TRUE, block_reason = ${reason || "Policy violation"} WHERE id = ${customerId}`;
  } else if (body.action === "unblock") {
    await sql`UPDATE admin_customers SET blocked = FALSE, block_reason = NULL WHERE id = ${customerId}`;
  } else if (body.action === "approve_delete") {
    await sql`
      UPDATE admin_customers
      SET full_name = 'Anonymized User',
          phone_10 = ${`0000${customerId.slice(-6).replace(/\D/g, "0").padEnd(6, "0")}`},
          email = NULL,
          street_address = 'Anonymized per retention policy',
          saved_addresses = '[]'::jsonb,
          marketing_consent = FALSE,
          delete_status = 'completed'
      WHERE id = ${customerId}
    `;
  } else if (body.action === "reject_delete") {
    await sql`UPDATE admin_customers SET delete_status = 'rejected' WHERE id = ${customerId}`;
  }

  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: `customer_${body.action}`,
    resource: "customers",
    entityId: customerId,
    oldValue: { blocked: prev.blocked, delete_status: prev.delete_status },
    newValue: { action: body.action },
    reason,
    ipAddress: auth.ip,
    userAgent: auth.userAgent,
  });

  const updated = await sql`SELECT * FROM admin_customers WHERE id = ${customerId} LIMIT 1`;
  return NextResponse.json({ ok: true, customer: formatCustomer(updated[0], false) });
}
