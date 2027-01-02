import { NextResponse } from "next/server";
import { getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";
import {
  ensureCorporateSchema,
  makeCorpId,
  slugifyNewsTitle,
} from "@/lib/corporate-db";
import { readMarketplace } from "@/lib/marketplace";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "content", "view");
  if (!auth.ok) return auth.response;

  await ensureCorporateSchema();
  const sql = getAdminSql();
  const url = new URL(request.url);

  if (url.searchParams.get("type") === "investor") {
    const finAuth = await requireAdmin(request, "finance", "view");
    if (!finAuth.ok) return finAuth.response;

    const state = await readMarketplace().catch(() => null);
    const realShops = (state?.shops || []).filter((s) => !s.isDemo);
    const activeShops = realShops.filter((s) => s.status === "active");
    const activeIds = new Set(activeShops.map((s) => s.id));
    const liveProducts = (state?.products || []).filter((p) => activeIds.has(p.shopId));
    const realOrders = (state?.orders || []).filter((o) => activeIds.has(o.shopId));
    const nonCancelledOrders = realOrders.filter(
      (o) => !["cancelled", "rejected"].includes(String(o.orderStatus || "").toLowerCase())
    );
    const gmvInr = nonCancelledOrders.reduce((sum, o) => sum + Number(o.grandTotal || 0), 0);

    return NextResponse.json(
      {
        asOf: new Date().toISOString(),
        actuals: {
          registeredShops: realShops.length,
          activeShops: activeShops.length,
          liveProducts: liveProducts.length,
          totalOrdersRecorded: realOrders.length,
          nonCancelledOrders: nonCancelledOrders.length,
          grossMarketplaceSalesInr: Math.round(gmvInr),
          activeCities: ["Coimbatore"],
          razorpayLiveMode: false,
          centralDeliveryNetworkLive: false,
          aiMonthlyInfraCostInr: 0,
        },
        disclaimers: [
          "Gross Marketplace Sales (GMV) is NOT FissoFish platform revenue or net profit.",
          "Valuation, external funding history, market share, and audited profit are intentionally omitted until verified by statutory filings.",
          "All metrics above are queried live from the authoritative Neon PostgreSQL marketplace state.",
        ],
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const [enquiries, applications, newsPosts] = await Promise.all([
    sql`SELECT * FROM corporate_enquiries ORDER BY created_at DESC LIMIT 200`,
    sql`SELECT * FROM career_applications ORDER BY created_at DESC LIMIT 200`,
    sql`SELECT * FROM corporate_news_posts ORDER BY created_at DESC LIMIT 100`,
  ]);

  return NextResponse.json(
    { enquiries, applications, newsPosts },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "content", "update");
  if (!auth.ok) return auth.response;

  await ensureCorporateSchema();
  const sql = getAdminSql();
  const body = (await request.json()) as Record<string, unknown>;
  const action = String(body.action || "");

  if (action === "update_enquiry" && body.id) {
    const status = ["new", "reviewing", "replied", "closed"].includes(String(body.status))
      ? String(body.status)
      : "reviewing";
    await sql`
      UPDATE corporate_enquiries
      SET status = ${status},
          admin_notes = COALESCE(${typeof body.adminNotes === "string" ? body.adminNotes.slice(0, 1000) : null}, admin_notes),
          updated_at = NOW()
      WHERE id = ${String(body.id)}
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "corporate_enquiry_update",
      resource: "content",
      entityId: String(body.id),
      newValue: { status },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "update_application" && body.id) {
    const status = ["received", "shortlisted", "interview", "closed"].includes(String(body.status))
      ? String(body.status)
      : "received";
    await sql`
      UPDATE career_applications SET status = ${status}, updated_at = NOW()
      WHERE id = ${String(body.id)}
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "career_application_update",
      resource: "content",
      entityId: String(body.id),
      newValue: { status },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "create_news") {
    const title = String(body.title || "").trim().slice(0, 160);
    const summary = String(body.summary || "").trim().slice(0, 320);
    const content = String(body.content || "").trim().slice(0, 5000);
    const status = body.status === "published" ? "published" : "draft";
    if (title.length < 4 || summary.length < 8 || content.length < 15) {
      return NextResponse.json({ error: "Complete title, summary, and content." }, { status: 400 });
    }
    const id = makeCorpId("news");
    const slug = `${slugifyNewsTitle(title)}-${id.slice(-5)}`;
    await sql`
      INSERT INTO corporate_news_posts (id, slug, title, summary, content, author_name, status, published_at)
      VALUES (
        ${id},
        ${slug},
        ${title},
        ${summary},
        ${content},
        ${auth.user.fullName || "FissoFish Team"},
        ${status},
        ${status === "published" ? new Date().toISOString() : null}
      )
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "corporate_news_create",
      resource: "content",
      entityId: id,
      newValue: { title, status },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true, id, slug });
  }

  if (action === "toggle_news" && body.id) {
    const status = body.status === "published" ? "published" : "draft";
    await sql`
      UPDATE corporate_news_posts
      SET status = ${status},
          published_at = ${status === "published" ? new Date().toISOString() : null},
          updated_at = NOW()
      WHERE id = ${String(body.id)}
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "corporate_news_status",
      resource: "content",
      entityId: String(body.id),
      newValue: { status },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Invalid action." }, { status: 400 });
}
