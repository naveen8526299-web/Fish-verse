import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import { readMarketplace } from "@/lib/marketplace";
import { hasValidCoords, extractIndian10Digits } from "@/lib/marketplace-types";

function mapOrderStatus(status: string): string {
  const s = (status || "").toLowerCase();
  if (s.includes("delivered") || s.includes("picked")) return "delivered";
  if (s.includes("out for delivery")) return "out_for_delivery";
  if (s.includes("ready")) return "packed";
  if (s.includes("cutting") || s.includes("cleaning")) return "cutting";
  if (s.includes("cancel") || s.includes("reject")) return "cancelled";
  return "placed";
}

function mapPaymentStatus(status: string): string {
  const s = (status || "").toUpperCase();
  if (s === "PAID") return "paid";
  if (s === "FAILED" || s.includes("FAIL")) return "failed";
  if (s === "REFUNDED" || s === "PARTIALLY_REFUNDED") return "refunded";
  if (s === "PARTIAL") return "partial";
  return "pending";
}

/**
 * Mirrors real marketplace shops, orders, customers, and delivery zones into
 * admin_ops_* tables idempotently so Super Admin always reflects live production data.
 */
export async function syncMarketplaceIntoAdminOps(): Promise<{
  shopsSynced: number;
  ordersSynced: number;
  customersSynced: number;
  zonesSynced: number;
}> {
  await ensureAdminSchema();
  const sql = getAdminSql();
  const mp = await readMarketplace();

  const realShops = (mp.shops || []).filter((s) => !s.isDemo);
  const realOrders = mp.orders || [];

  // Aggregate order metrics per shop and per customer phone
  const shopOrderCount = new Map<string, number>();
  const shopRevenue = new Map<string, number>();
  const customerMap = new Map<
    string,
    {
      id: string;
      fullName: string;
      phone10: string;
      area: string;
      pincode: string;
      streetAddress: string;
      totalOrders: number;
      totalSpent: number;
      createdAt: string;
    }
  >();

  for (const o of realOrders) {
    shopOrderCount.set(o.shopId, (shopOrderCount.get(o.shopId) || 0) + 1);
    shopRevenue.set(o.shopId, (shopRevenue.get(o.shopId) || 0) + Number(o.grandTotal || 0));

    const phone10 = extractIndian10Digits(o.customerPhone || "") || (o.customerPhone || "").replace(/\D/g, "").slice(-10);
    if (phone10.length === 10) {
      const existing = customerMap.get(phone10);
      if (existing) {
        existing.totalOrders += 1;
        existing.totalSpent += Number(o.grandTotal || 0);
      } else {
        customerMap.set(phone10, {
          id: `cust_${phone10}`,
          fullName: o.customerName || "Customer",
          phone10,
          area: o.deliveryAddress?.split(",").slice(-2, -1)[0]?.trim() || "",
          pincode: (o.deliveryAddress?.match(/\b(\d{6})\b/)?.[1] || ""),
          streetAddress: o.deliveryAddress || "",
          totalOrders: 1,
          totalSpent: Number(o.grandTotal || 0),
          createdAt: o.createdAt || new Date().toISOString(),
        });
      }
    }
  }

  // 1. Sync real shops
  for (const s of realShops) {
    const valid = hasValidCoords(s.lat, s.lng);
    const status =
      s.status === "rejected"
        ? "rejected"
        : s.status === "suspended"
        ? "suspended"
        : s.status === "pending"
        ? "pending"
        : "active";
    await sql`
      INSERT INTO admin_ops_shops (
        id, slug, name, owner_name, owner_phone, area, city, pincode, address,
        lat, lng, status, subscription_status, rating, total_orders, revenue_inr,
        fssai_number, is_demo, is_online
      ) VALUES (
        ${s.id}, ${s.slug}, ${s.name}, ${s.name}, ${s.phone || ""},
        ${s.area || ""}, ${s.city || ""}, ${s.pincode || ""},
        ${s.address || ""}, ${valid ? Number(s.lat) : null}, ${valid ? Number(s.lng) : null},
        ${status}, 'trialing', ${Number(s.rating || 0)},
        ${shopOrderCount.get(s.id) || 0}, ${Math.round(shopRevenue.get(s.id) || 0)},
        ${s.fssaiNumber || ""}, FALSE, ${Boolean(s.isOpen)}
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
        total_orders = EXCLUDED.total_orders,
        revenue_inr = EXCLUDED.revenue_inr,
        is_demo = FALSE,
        is_online = EXCLUDED.is_online,
        updated_at = NOW()
    `;

    // Ensure delivery zone mirror row exists for every real shop
    const zoneId = `zone_${s.id}`;
    await sql`
      INSERT INTO admin_delivery_zones (
        id, shop_id, shop_name, area_name, pincode, radius_km, base_fee_inr,
        per_km_fee_inr, free_above_inr, fallback_provider, active, is_demo
      ) VALUES (
        ${zoneId}, ${s.id}, ${s.name}, ${s.area || s.city || ""}, ${s.pincode || ""},
        ${Number(s.maxDeliveryRadiusKm || 12)}, ${Number(s.deliveryBaseFee || 25)},
        ${Number(s.deliveryPerKmFee || 8)}, ${Number(s.freeDeliveryMinBill || 699)},
        'PORTER_2W', ${s.deliveryEnabled !== false}, FALSE
      )
      ON CONFLICT (id) DO UPDATE SET
        shop_name = EXCLUDED.shop_name,
        area_name = EXCLUDED.area_name,
        pincode = EXCLUDED.pincode,
        radius_km = EXCLUDED.radius_km,
        base_fee_inr = EXCLUDED.base_fee_inr,
        per_km_fee_inr = EXCLUDED.per_km_fee_inr,
        free_above_inr = EXCLUDED.free_above_inr,
        active = EXCLUDED.active,
        is_demo = FALSE
    `;
  }

  // Lookup active plan commission % per shop so reconciliation never hardcodes 8% on delivery+tip
  const commRows = await sql`
    SELECT s.shop_id, COALESCE(p.commission_pct, 8)::float AS commission_pct
    FROM admin_subscriptions s
    LEFT JOIN admin_plans p ON p.id = s.plan_id
    WHERE s.status IN ('active', 'trialing')
  `.catch(() => [] as Array<Record<string, unknown>>);
  const commByShop = new Map<string, number>();
  for (const r of commRows) {
    commByShop.set(String(r.shop_id), Number(r.commission_pct ?? 8));
  }

  // 2. Sync real orders
  for (const o of realOrders) {
    const phone10 = extractIndian10Digits(o.customerPhone || "") || (o.customerPhone || "").replace(/\D/g, "").slice(-10) || "0000000000";
    const itemsJson = JSON.stringify(o.items || []);
    const grandTotal = Number(o.grandTotal || 0);
    const deliveryFee = Number(o.deliveryFee || 0);
    const tip = Number(o.deliveryTip || 0);
    const commissionableSubtotal = Math.max(0, grandTotal - deliveryFee - tip);
    const shopCommPct = commByShop.get(o.shopId) ?? 8;
    const platformFee = Math.round((commissionableSubtotal * shopCommPct) / 100);
    const createdAt = o.createdAt || new Date().toISOString();
    await sql`
      INSERT INTO admin_ops_orders (
        id, invoice_number, shop_id, shop_name, customer_name, customer_phone_10,
        street_address, area, pincode, order_status, payment_status, payment_method,
        grand_total, platform_fee, delivery_fee, eta_mins, items,
        is_demo, created_at, updated_at
      ) VALUES (
        ${o.id}, ${o.invoiceNumber}, ${o.shopId}, ${o.shopName}, ${o.customerName || "Customer"},
        ${phone10}, ${o.deliveryAddress || ""},
        ${o.deliveryAddress?.split(",").slice(-2, -1)[0]?.trim() || ""},
        ${o.deliveryAddress?.match(/\b(\d{6})\b/)?.[1] || ""},
        ${mapOrderStatus(o.orderStatus)}, ${mapPaymentStatus(o.paymentStatus)},
        ${o.paymentMethod || "UPI_QR"}, ${grandTotal}, ${platformFee}, ${deliveryFee},
        ${Number(o.detectedEtaMins || 35)}, ${itemsJson}::jsonb,
        FALSE, ${createdAt}::timestamptz, NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        order_status = EXCLUDED.order_status,
        payment_status = EXCLUDED.payment_status,
        grand_total = EXCLUDED.grand_total,
        platform_fee = EXCLUDED.platform_fee,
        delivery_fee = EXCLUDED.delivery_fee,
        updated_at = NOW()
    `;
  }

  // 3. Sync real customers
  for (const c of customerMap.values()) {
    await sql`
      INSERT INTO admin_customers (
        id, full_name, phone_10, area, pincode, street_address,
        total_orders, total_spent, is_demo, created_at
      ) VALUES (
        ${c.id}, ${c.fullName}, ${c.phone10}, ${c.area}, ${c.pincode}, ${c.streetAddress},
        ${c.totalOrders}, ${Math.round(c.totalSpent)}, FALSE, ${c.createdAt}::timestamptz
      )
      ON CONFLICT (id) DO UPDATE SET
        full_name = EXCLUDED.full_name,
        total_orders = EXCLUDED.total_orders,
        total_spent = EXCLUDED.total_spent,
        is_demo = FALSE
    `;
  }

  return {
    shopsSynced: realShops.length,
    ordersSynced: realOrders.length,
    customersSynced: customerMap.size,
    zonesSynced: realShops.length,
  };
}
