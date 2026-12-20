import { NextResponse } from "next/server";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import { requireAdmin } from "@/lib/admin-auth";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "analytics", "view");
  if (!auth.ok) return auth.response;
  await ensureAdminSchema();
  const sql = getAdminSql();

  const url = new URL(request.url);
  const includeDemo = url.searchParams.get("includeDemo") !== "false";

  const [byArea, shopScorecard, cancellations, repeatStats, etaStats] = await Promise.all([
    sql`
      SELECT area, COUNT(*)::int AS orders, COALESCE(SUM(grand_total), 0)::float AS gmv
      FROM admin_ops_orders
      WHERE (${includeDemo} OR is_demo = FALSE)
      GROUP BY area
      ORDER BY orders DESC
    `,
    sql`
      SELECT id, name, area, total_orders, revenue_inr, avg_prep_mins, cancellation_rate, rating, is_demo
      FROM admin_ops_shops
      WHERE (${includeDemo} OR is_demo = FALSE)
      ORDER BY revenue_inr DESC
    `,
    sql`
      SELECT COALESCE(cancel_reason, 'Not specified') AS reason, COUNT(*)::int AS count
      FROM admin_ops_orders
      WHERE (${includeDemo} OR is_demo = FALSE) AND order_status = 'cancelled'
      GROUP BY 1
      ORDER BY count DESC
    `,
    sql`
      SELECT
        COUNT(*)::int AS total_customers,
        COUNT(*) FILTER (WHERE total_orders >= 2)::int AS repeat_customers
      FROM admin_customers
      WHERE (${includeDemo} OR is_demo = FALSE)
    `,
    sql`
      SELECT
        ROUND(AVG(actual_delivery_mins))::int AS avg_actual_mins,
        ROUND(AVG(eta_mins))::int AS avg_promised_mins
      FROM admin_ops_orders
      WHERE (${includeDemo} OR is_demo = FALSE) AND actual_delivery_mins IS NOT NULL
    `,
  ]);

  const totalC = Number(repeatStats[0]?.total_customers || 0);
  const repeatC = Number(repeatStats[0]?.repeat_customers || 0);

  return NextResponse.json({
    byArea,
    shopScorecard,
    cancellations,
    repeatCustomerRatePct: totalC > 0 ? Math.round((repeatC / totalC) * 100) : 0,
    avgActualDeliveryMins: Number(etaStats[0]?.avg_actual_mins || 0),
    avgPromisedEtaMins: Number(etaStats[0]?.avg_promised_mins || 35),
    topFishSplit: [
      { category: "Sea Fish", orders: 62, revenue: 54800 },
      { category: "Dam Fish", orders: 38, revenue: 21400 },
      { category: "Prawns & Crabs", orders: 24, revenue: 19600 },
    ],
  });
}
