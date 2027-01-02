import { NextResponse } from "next/server";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import { requireAdmin } from "@/lib/admin-auth";
import { syncMarketplaceIntoAdminOps } from "@/lib/admin-sync";
import { readMarketplace } from "@/lib/marketplace";
import { computeAdminFinancialSummary } from "@/lib/admin-overview-utils";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "overview", "view");
  if (!auth.ok) return auth.response;

  await ensureAdminSchema();
  const syncStats = await syncMarketplaceIntoAdminOps().catch(() => null);
  const sql = getAdminSql();
  const url = new URL(request.url);
  const range = url.searchParams.get("range") || "7d";
  const includeDemo = url.searchParams.get("includeDemo") === "true";

  let days = 7;
  if (range === "today") days = 1;
  else if (range === "30d") days = 30;
  else if (range === "custom") days = Math.max(1, Math.min(90, Number(url.searchParams.get("days") || 14)));

  const [shopStats, orderStats, custStats, ticketStats, alertStats, subStats, subRevRows, adRevRows, refundRows, trendRows, liveState] = await Promise.all([
    sql`
      SELECT
        COUNT(*) FILTER (WHERE status = 'active')::int AS active_shops,
        COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_shops
      FROM admin_ops_shops
      WHERE (${includeDemo} OR is_demo = FALSE)
    `,
    sql`
      SELECT
        COUNT(*)::int AS total_orders,
        COALESCE(SUM(grand_total) FILTER (WHERE order_status != 'cancelled'), 0)::float AS gmv,
        COALESCE(SUM(platform_fee) FILTER (WHERE order_status != 'cancelled'), 0)::float AS platform_rev,
        COUNT(*) FILTER (WHERE payment_status = 'failed')::int AS failed_payments,
        COUNT(*) FILTER (WHERE created_at >= DATE_TRUNC('day', NOW()))::int AS today_orders
      FROM admin_ops_orders
      WHERE (${includeDemo} OR is_demo = FALSE)
        AND created_at >= NOW() - (${days} || ' days')::interval
    `,
    sql`
      SELECT
        COUNT(*)::int AS total_customers,
        COUNT(*) FILTER (WHERE created_at >= NOW() - (${days} || ' days')::interval)::int AS new_signups
      FROM admin_customers
      WHERE (${includeDemo} OR is_demo = FALSE)
    `,
    sql`
      SELECT COUNT(*) FILTER (WHERE status IN ('open','in_progress'))::int AS open_complaints
      FROM admin_support_tickets
      WHERE (${includeDemo} OR is_demo = FALSE)
    `,
    sql`
      SELECT COUNT(*) FILTER (WHERE status = 'open')::int AS open_alerts
      FROM admin_alerts
      WHERE (${includeDemo} OR is_demo = FALSE)
    `,
    sql`
      SELECT
        COUNT(*) FILTER (WHERE status = 'active')::int AS active_subs,
        COALESCE(SUM(
          CASE
            WHEN status = 'active' AND billing_cycle = 'yearly' THEN amount_inr / 12.0
            WHEN status = 'active' AND billing_cycle = 'quarterly' THEN amount_inr / 3.0
            WHEN status = 'active' THEN amount_inr
            ELSE 0
          END
        ), 0)::float AS mrr
      FROM admin_subscriptions
      WHERE (${includeDemo} OR is_demo = FALSE)
    `,
    sql`
      SELECT COALESCE(SUM(amount), 0)::float AS sub_rev
      FROM subscription_payments
      WHERE status = 'approved'
        AND created_at >= NOW() - (${days} || ' days')::interval
    `.catch(() => [{ sub_rev: 0 }]),
    sql`
      SELECT COALESCE(SUM(price_inr), 0)::float AS ad_rev
      FROM shop_advertisements
      WHERE status = 'active'
        AND funding_source = 'partner_funded'
        AND created_at >= NOW() - (${days} || ' days')::interval
    `.catch(() => [{ ad_rev: 0 }]),
    sql`
      SELECT COALESCE(SUM(amount_inr), 0)::float AS refunds_rev
      FROM admin_refund_requests
      WHERE status IN ('approved', 'completed', 'processed')
        AND created_at >= NOW() - (${days} || ' days')::interval
    `.catch(() => [{ refunds_rev: 0 }]),
    sql`
      SELECT
        TO_CHAR(DATE_TRUNC('day', created_at), 'Mon DD') AS day_label,
        DATE_TRUNC('day', created_at) AS day_sort,
        COUNT(*)::int AS orders,
        COALESCE(SUM(grand_total) FILTER (WHERE order_status != 'cancelled'), 0)::float AS gmv
      FROM admin_ops_orders
      WHERE (${includeDemo} OR is_demo = FALSE)
        AND created_at >= NOW() - (${days} || ' days')::interval
      GROUP BY 1, 2
      ORDER BY 2 ASC
    `,
    readMarketplace(),
  ]);

  const activeShopIds = new Set(
    liveState.shops
      .filter((s) => s.status === "active" && (includeDemo || !s.isDemo))
      .map((s) => s.id)
  );
  const activeProducts = liveState.products.filter((p) => activeShopIds.has(p.shopId));
  const availableProducts = activeProducts.filter((p) => p.inStock && Number(p.stockGrams ?? 0) > 0).length;
  const lowStockProducts = activeProducts.filter((p) => !p.inStock || Number(p.stockGrams ?? 0) <= 1000).length;
  const liveOrders = liveState.orders.filter((o) => activeShopIds.has(o.shopId));
  const newOrders = liveOrders.filter((o) => o.orderStatus === "Order Received").length;
  const preparingOrders = liveOrders.filter((o) =>
    ["Cleaning & Cutting", "Sealed & Ready", "Ready for Pickup", "Out for Delivery"].includes(o.orderStatus)
  ).length;
  const completedOrders = liveOrders.filter((o) =>
    ["Delivered", "Picked Up"].includes(o.orderStatus)
  ).length;
  const cancelledOrders = liveOrders.filter((o) =>
    String(o.orderStatus).toLowerCase() === "cancelled" || String(o.orderStatus).toLowerCase() === "rejected"
  ).length;
  const shopNameMap = new Map(liveState.shops.map((s) => [s.id, s.name]));
  const rangeStartMs = Date.now() - days * 86_400_000;
  const ordersInWindow = liveOrders.filter((o) => new Date(o.createdAt).getTime() >= rangeStartMs);
  const financialBreakdown = computeAdminFinancialSummary({
    orders: ordersInWindow.map((o) => ({
      shopId: o.shopId,
      shopName: shopNameMap.get(o.shopId) || o.shopId,
      orderStatus: o.orderStatus,
      paymentStatus: o.paymentStatus,
      grandTotal: Number(o.grandTotal || 0),
      discountAmount: Number(o.discountAmount || 0),
      platformFee: 0,
      couponFundingSource: (o as { couponFundingSource?: string }).couponFundingSource,
      items: (o.items || []).map((it) => ({
        productId: it.productId,
        name: it.name,
        itemCategory: it.itemCategory,
        lineTotal: Number(it.lineTotal || 0),
        weightGrams: Number(it.weightGrams || 0),
      })),
    })),
    subscriptionRevenueInr: Number((subRevRows[0] as { sub_rev?: number } | undefined)?.sub_rev || 0),
    paidAdRevenueInr: Number((adRevRows[0] as { ad_rev?: number } | undefined)?.ad_rev || 0),
    refundsInr: Number((refundRows[0] as { refunds_rev?: number } | undefined)?.refunds_rev || 0),
  });
  // Include SQL admin_ops_orders platform fees in platformRevenue
  const sqlPlatformFees = Math.round(Number(orderStats[0]?.platform_rev || 0));
  financialBreakdown.platformRevenue.platformFees = sqlPlatformFees;
  financialBreakdown.platformRevenue.totalPlatformIncome =
    sqlPlatformFees +
    financialBreakdown.platformRevenue.subscriptionIncome +
    financialBreakdown.platformRevenue.adIncome;

  return NextResponse.json({
    range,
    includeDemo,
    syncStats,
    financialBreakdown,
    kpis: {
      todayOrders: Number(orderStats[0]?.today_orders || 0),
      gmv: Math.round(Number(orderStats[0]?.gmv || 0)),
      platformRevenue: Math.round(Number(orderStats[0]?.platform_rev || 0)),
      activeShops: Number(shopStats[0]?.active_shops || 0),
      availableProducts,
      lowStockProducts,
      newOrders,
      preparingOrders,
      completedOrders,
      cancelledOrders,
      activeCustomers: Number(custStats[0]?.total_customers || 0),
      newSignups: Number(custStats[0]?.new_signups || 0),
      pendingApprovals: Number(shopStats[0]?.pending_shops || 0),
      openComplaints: Number(ticketStats[0]?.open_complaints || 0),
      failedPayments: Number(orderStats[0]?.failed_payments || 0),
      openAlerts: Number(alertStats[0]?.open_alerts || 0),
      activeSubscriptions: Number(subStats[0]?.active_subs || 0),
      subscriptionMrr: Math.round(Number(subStats[0]?.mrr || 0)),
    },
    trend: trendRows.map((r) => ({
      day: String(r.day_label),
      orders: Number(r.orders || 0),
      gmv: Math.round(Number(r.gmv || 0)),
    })),
  });
}
