import { ensureAdminSchema, getAdminSql } from "./admin-db";

/**
 * Idempotent Coimbatore operations demo seed (`is_demo = true`).
 * CRITICAL: Never creates any loginable shop owner Auth accounts.
 */
export async function seedDemoOpsData(): Promise<{ seeded: Record<string, number> }> {
  await ensureAdminSchema();
  const sql = getAdminSql();

  const shops = [
    {
      id: "demo-shop-gandhipuram",
      slug: "demo-kovai-sea-fresh",
      name: "Kovai Sea Fresh",
      owner_name: "Sample Partner (Demo)",
      owner_phone: "9840100101",
      area: "Gandhipuram",
      pincode: "641012",
      address: "100 Feet Road, Gandhipuram, Coimbatore 641012",
      lat: 11.01827,
      lng: 76.96777,
      status: "active",
      sub: "active",
      rating: 4.8,
      orders: 142,
      rev: 128400,
      prep: 18,
      cancel: 1.2,
      fssai: "12425008001012",
      online: true,
    },
    {
      id: "demo-shop-rspuram",
      slug: "demo-rs-puram-dam-catch",
      name: "RS Puram Dam Catch",
      owner_name: "Sample Partner (Demo)",
      owner_phone: "9840100102",
      area: "RS Puram",
      pincode: "641002",
      address: "DB Road, RS Puram, Coimbatore 641002",
      lat: 11.0082,
      lng: 76.9496,
      status: "pending",
      sub: "trialing",
      rating: 4.6,
      orders: 0,
      rev: 0,
      prep: 25,
      cancel: 0,
      fssai: "12425008002018",
      online: false,
    },
    {
      id: "demo-shop-peelamedu",
      slug: "demo-peelamedu-harbour-fish",
      name: "Peelamedu Harbour Fish",
      owner_name: "Sample Partner (Demo)",
      owner_phone: "9840100103",
      area: "Peelamedu",
      pincode: "641004",
      address: "Avinashi Road, Peelamedu, Coimbatore 641004",
      lat: 11.0289,
      lng: 77.0029,
      status: "active",
      sub: "past_due",
      rating: 4.3,
      orders: 78,
      rev: 68200,
      prep: 29,
      cancel: 6.4,
      fssai: "12425008003044",
      online: false,
    },
    {
      id: "demo-shop-racecourse",
      slug: "demo-race-course-coastal",
      name: "Race Course Coastal Cut",
      owner_name: "Sample Partner (Demo)",
      owner_phone: "9840100104",
      area: "Race Course",
      pincode: "641018",
      address: "Race Course Road, Coimbatore 641018",
      lat: 11.0018,
      lng: 76.9762,
      status: "suspended",
      sub: "cancelled",
      rating: 3.9,
      orders: 31,
      rev: 24500,
      prep: 38,
      cancel: 14.2,
      fssai: "12425008004099",
      online: false,
    },
  ];

  for (const s of shops) {
    await sql`
      INSERT INTO admin_ops_shops (
        id, slug, name, owner_name, owner_phone, area, city, pincode, address,
        lat, lng, status, subscription_status, rating, total_orders, revenue_inr,
        avg_prep_mins, cancellation_rate, fssai_number, kyc_docs, notes, is_demo, is_online
      ) VALUES (
        ${s.id}, ${s.slug}, ${s.name}, ${s.owner_name}, ${s.owner_phone}, ${s.area}, 'Coimbatore', ${s.pincode}, ${s.address},
        ${s.lat}, ${s.lng}, ${s.status}, ${s.sub}, ${s.rating}, ${s.orders}, ${s.rev},
        ${s.prep}, ${s.cancel}, ${s.fssai},
        ${JSON.stringify([
          { type: "FSSAI Certificate", label: `FSSAI-${s.fssai}.pdf`, url: "/images/sea-fish.webp", verified: s.status === "active" },
          { type: "Shop Front Photo", label: `${s.slug}-front.webp`, url: "/images/dam-fish.webp", verified: true },
        ])}::jsonb,
        ${JSON.stringify([
          { at: new Date().toISOString(), by: "system", text: "Seeded Coimbatore demo ops record (is_demo = true)." },
        ])}::jsonb,
        TRUE, ${s.online}
      ) ON CONFLICT (id) DO NOTHING
    `;
  }

  const customers = [
    { id: "demo-cust-1", name: "Aravind Kumar", phone: "9840111201", area: "Gandhipuram", pin: "641012", street: "18 Cross Cut Rd, Gandhipuram", orders: 12, spent: 9840, consent: true, del: false },
    { id: "demo-cust-2", name: "Priya Lakshmi", phone: "9840111202", area: "RS Puram", pin: "641002", street: "42 West Club Rd, RS Puram", orders: 7, spent: 5620, consent: true, del: false },
    { id: "demo-cust-3", name: "Karthik Sundaram", phone: "9840111203", area: "Peelamedu", pin: "641004", street: "9 Hope College Rd, Peelamedu", orders: 4, spent: 3180, consent: false, del: false },
    { id: "demo-cust-4", name: "Meena Devi", phone: "9840111204", area: "Saibaba Colony", pin: "641011", street: "22 NSR Rd, Saibaba Colony", orders: 9, spent: 7450, consent: true, del: true },
    { id: "demo-cust-5", name: "Suresh Babu", phone: "9840111205", area: "Race Course", pin: "641018", street: "5 Thomas Park, Race Course", orders: 2, spent: 1490, consent: false, del: false },
  ];

  for (const c of customers) {
    await sql`
      INSERT INTO admin_customers (
        id, full_name, phone_10, email, area, pincode, street_address, saved_addresses,
        total_orders, total_spent, marketing_consent, consent_timestamp, consent_source,
        delete_requested, delete_status, is_demo
      ) VALUES (
        ${c.id}, ${c.name}, ${c.phone}, ${`${c.id}@example.invalid`}, ${c.area}, ${c.pin}, ${c.street},
        ${JSON.stringify([{ label: "Home", address: c.street, area: c.area, pincode: c.pin }])}::jsonb,
        ${c.orders}, ${c.spent}, ${c.consent},
        ${c.consent ? new Date().toISOString() : null},
        ${c.consent ? "checkout_checkbox" : null},
        ${c.del}, ${c.del ? "pending" : null}, TRUE
      ) ON CONFLICT (id) DO NOTHING
    `;
  }

  const now = Date.now();
  const orders = [
    { id: "demo-ord-1", inv: "FSO-CBE-9001", shopId: "demo-shop-gandhipuram", shop: "Kovai Sea Fresh", custId: "demo-cust-1", cust: "Aravind Kumar", phone: "9840111201", area: "Gandhipuram", pin: "641012", street: "18 Cross Cut Rd", st: "delivered", pay: "paid", method: "RAZORPAY", total: 920, late: false, stuck: false, disp: false, minsAgo: 320, actual: 26 },
    { id: "demo-ord-2", inv: "FSO-CBE-9002", shopId: "demo-shop-gandhipuram", shop: "Kovai Sea Fresh", custId: "demo-cust-2", cust: "Priya Lakshmi", phone: "9840111202", area: "RS Puram", pin: "641002", street: "42 West Club Rd", st: "out_for_delivery", pay: "paid", method: "UPI", total: 1180, late: true, stuck: false, disp: false, minsAgo: 58, actual: null },
    { id: "demo-ord-3", inv: "FSO-CBE-9003", shopId: "demo-shop-peelamedu", shop: "Peelamedu Harbour Fish", custId: "demo-cust-3", cust: "Karthik Sundaram", phone: "9840111203", area: "Peelamedu", pin: "641004", street: "9 Hope College Rd", st: "packing", pay: "paid", method: "UPI", total: 640, late: false, stuck: true, disp: false, minsAgo: 72, actual: null },
    { id: "demo-ord-4", inv: "FSO-CBE-9004", shopId: "demo-shop-peelamedu", shop: "Peelamedu Harbour Fish", custId: "demo-cust-4", cust: "Meena Devi", phone: "9840111204", area: "Saibaba Colony", pin: "641011", street: "22 NSR Rd", st: "delivered", pay: "failed", method: "RAZORPAY", total: 790, late: false, stuck: false, disp: true, minsAgo: 180, actual: 34 },
    { id: "demo-ord-5", inv: "FSO-CBE-9005", shopId: "demo-shop-gandhipuram", shop: "Kovai Sea Fresh", custId: "demo-cust-5", cust: "Suresh Babu", phone: "9840111205", area: "Race Course", pin: "641018", street: "5 Thomas Park", st: "cancelled", pay: "refunded", method: "UPI", total: 540, late: false, stuck: false, disp: false, minsAgo: 1440, actual: null },
    { id: "demo-ord-6", inv: "FSO-CBE-9006", shopId: "demo-shop-gandhipuram", shop: "Kovai Sea Fresh", custId: "demo-cust-1", cust: "Aravind Kumar", phone: "9840111201", area: "Gandhipuram", pin: "641012", street: "18 Cross Cut Rd", st: "delivered", pay: "paid", method: "COD", total: 860, late: false, stuck: false, disp: false, minsAgo: 2880, actual: 24 },
  ];

  for (const o of orders) {
    const createdAt = new Date(now - o.minsAgo * 60_000).toISOString();
    await sql`
      INSERT INTO admin_ops_orders (
        id, invoice_number, shop_id, shop_name, customer_id, customer_name, customer_phone_10,
        street_address, area, pincode, order_status, payment_status, payment_method,
        grand_total, platform_fee, delivery_fee, eta_mins, actual_delivery_mins,
        items, weight_history, timeline, sealed_parcel_url,
        rider_name, rider_phone, rider_provider,
        is_late, is_stuck, is_disputed, flagged, cancel_reason, is_demo, created_at
      ) VALUES (
        ${o.id}, ${o.inv}, ${o.shopId}, ${o.shop}, ${o.custId}, ${o.cust}, ${o.phone},
        ${o.street}, ${o.area}, ${o.pin}, ${o.st}, ${o.pay}, ${o.method},
        ${o.total}, 6, 35, 35, ${o.actual},
        ${JSON.stringify([{ name: "Vanjaram (Seer Fish)", category: "Sea", cut: "Fry Slices", grossKg: 1.0, netKg: 0.72, rate: 880 }])},
        ${JSON.stringify([{ at: createdAt, item: "Vanjaram", grossKg: 1.0, netKg: 0.72, note: "Weighed at cutting block" }])},
        ${JSON.stringify([
          { status: "placed", at: createdAt },
          { status: o.st, at: new Date(now - Math.max(2, o.minsAgo - 15) * 60_000).toISOString() },
        ])},
        '/images/vanjaram.webp',
        'Prakash M', '9840998811', 'PORTER_2W',
        ${o.late}, ${o.stuck}, ${o.disp}, ${o.late || o.stuck || o.disp},
        ${o.st === "cancelled" ? "Customer requested slot change" : null},
        TRUE, ${createdAt}
      ) ON CONFLICT (id) DO NOTHING
    `;
  }

  const catalogue = [
    { id: "demo-cat-vanjaram", en: "Vanjaram (Seer Fish)", ta: "வஞ்சரம்", cat: "Sea", photo: "/images/vanjaram.webp", y: 74, prot: 21.5, cal: 128, o3: 1.8, status: "approved", shopId: null, shopName: null },
    { id: "demo-cat-rohu", en: "Rohu (Dam Carp)", ta: "ரோகு", cat: "Dam", photo: "/images/dam-fish.webp", y: 68, prot: 16.6, cal: 97, o3: 0.7, status: "approved", shopId: null, shopName: null },
    { id: "demo-cat-prawns", en: "Tiger Prawns", ta: "புலி இறால்", cat: "Shellfish", photo: "/images/prawns-crab.webp", y: 62, prot: 20.1, cal: 99, o3: 0.5, status: "approved", shopId: null, shopName: null },
    { id: "demo-cat-pending-1", en: "Sheela (Barracuda)", ta: "சீலா மீன்", cat: "Sea", photo: "/images/sea-fish.webp", y: 71, prot: 19.8, cal: 112, o3: 1.1, status: "pending", shopId: "demo-shop-gandhipuram", shopName: "Kovai Sea Fresh" },
  ];

  for (const item of catalogue) {
    await sql`
      INSERT INTO admin_catalogue_items (
        id, name_en, name_ta, category, photo_url, net_yield_pct,
        protein_g, calories, omega3_g, nutrition_source, nutrition_verified_date,
        approval_status, submitted_by_shop_id, submitted_by_shop_name, is_demo
      ) VALUES (
        ${item.id}, ${item.en}, ${item.ta}, ${item.cat}, ${item.photo}, ${item.y},
        ${item.prot}, ${item.cal}, ${item.o3}, 'IFCT 2017 (NIN Hyderabad)', '2026-01-15',
        ${item.status}, ${item.shopId}, ${item.shopName}, TRUE
      ) ON CONFLICT (id) DO NOTHING
    `;
  }

  // Subscriptions, Refunds, Payouts
  await sql`
    INSERT INTO admin_subscriptions (id, shop_id, shop_name, plan_id, plan_name, status, amount_inr, renewal_date, is_demo)
    VALUES
      ('demo-sub-1', 'demo-shop-gandhipuram', 'Kovai Sea Fresh', 'elite', 'Elite', 'active', 1999, NOW() + interval '18 days', TRUE),
      ('demo-sub-2', 'demo-shop-rspuram', 'RS Puram Dam Catch', 'starter', 'Starter', 'trialing', 499, NOW() + interval '10 days', TRUE),
      ('demo-sub-3', 'demo-shop-peelamedu', 'Peelamedu Harbour Fish', 'professional', 'Professional', 'past_due', 999, NOW() - interval '3 days', TRUE)
    ON CONFLICT (id) DO NOTHING
  `;

  await sql`
    INSERT INTO admin_refund_requests (id, order_id, invoice_number, shop_name, customer_name, amount_inr, reason, status, requested_by, is_demo)
    VALUES
      ('demo-ref-1', 'demo-ord-4', 'FSO-CBE-9004', 'Peelamedu Harbour Fish', 'Meena Devi', 250, 'Partial weight variance after cleaning', 'pending', 'customer_care', TRUE),
      ('demo-ref-2', 'demo-ord-5', 'FSO-CBE-9005', 'Kovai Sea Fresh', 'Suresh Babu', 540, 'Customer cancelled before cutting', 'approved', 'ops_manager', TRUE)
    ON CONFLICT (id) DO NOTHING
  `;

  await sql`
    INSERT INTO admin_payouts (id, shop_id, shop_name, period_label, gross_gmv, commission_inr, net_payout_inr, status, is_demo)
    VALUES
      ('demo-pay-1', 'demo-shop-gandhipuram', 'Kovai Sea Fresh', 'Dec 13 – Dec 19', 42800, 3424, 39376, 'scheduled', TRUE),
      ('demo-pay-2', 'demo-shop-peelamedu', 'Peelamedu Harbour Fish', 'Dec 13 – Dec 19', 18400, 1472, 16928, 'hold', TRUE)
    ON CONFLICT (id) DO NOTHING
  `;

  // Delivery Zones & Active Deliveries centered on Gandhipuram
  await sql`
    INSERT INTO admin_delivery_zones (id, shop_id, shop_name, area_name, pincode, radius_km, base_fee_inr, per_km_fee_inr, free_above_inr, own_rider_name, own_rider_phone, fallback_provider, is_demo)
    VALUES
      ('demo-dz-1', 'demo-shop-gandhipuram', 'Kovai Sea Fresh', 'Gandhipuram', '641012', 6, 30, 8, 799, 'Senthil K', '9840551101', 'PORTER_2W', TRUE),
      ('demo-dz-2', 'demo-shop-peelamedu', 'Peelamedu Harbour Fish', 'Peelamedu', '641004', 8, 35, 9, 899, 'Ramesh P', '9840551102', 'RAPIDO_PARCEL', TRUE)
    ON CONFLICT (id) DO NOTHING
  `;

  await sql`
    INSERT INTO admin_active_deliveries (id, order_id, invoice_number, shop_name, pickup_lat, pickup_lng, drop_lat, drop_lng, area, provider, rider_name, rider_phone, status, eta_mins, is_demo)
    VALUES
      ('demo-del-1', 'demo-ord-2', 'FSO-CBE-9002', 'Kovai Sea Fresh', 11.01827, 76.96777, 11.0082, 76.9496, 'RS Puram', 'PORTER_2W', 'Prakash M', '9840998811', 'in_transit', 12, TRUE),
      ('demo-del-2', 'demo-ord-3', 'FSO-CBE-9003', 'Peelamedu Harbour Fish', 11.0289, 77.0029, 11.0215, 76.9921, 'Peelamedu', 'OWN_RIDER', 'Ramesh P', '9840551102', 'packing', 28, TRUE)
    ON CONFLICT (id) DO NOTHING
  `;

  // Support Tickets
  await sql`
    INSERT INTO admin_support_tickets (id, order_id, invoice_number, shop_name, customer_id, customer_name, customer_phone_10, subject, category, priority, status, sla_due_at, csat_score, notes, is_demo)
    VALUES
      ('demo-tkt-1', 'demo-ord-4', 'FSO-CBE-9004', 'Peelamedu Harbour Fish', 'demo-cust-4', 'Meena Devi', '9840111204', 'Weight difference on Vanjaram pack', 'weight', 'high', 'open', NOW() - interval '20 minutes', NULL, '[{"by":"system","at":"2026-12-20T03:00:00Z","text":"Customer uploaded scale photo."}]'::jsonb, TRUE),
      ('demo-tkt-2', 'demo-ord-2', 'FSO-CBE-9002', 'Kovai Sea Fresh', 'demo-cust-2', 'Priya Lakshmi', '9840111202', 'Rider ETA exceeded by 15 mins', 'delivery', 'normal', 'in_progress', NOW() + interval '40 minutes', NULL, '[]'::jsonb, TRUE),
      ('demo-tkt-3', 'demo-ord-1', 'FSO-CBE-9001', 'Kovai Sea Fresh', 'demo-cust-1', 'Aravind Kumar', '9840111201', 'Praise for clean curry cut', 'feedback', 'low', 'resolved', NOW() + interval '4 hours', 5, '[]'::jsonb, TRUE)
    ON CONFLICT (id) DO NOTHING
  `;

  // Coupons
  await sql`
    INSERT INTO admin_coupons (id, code, discount_type, discount_value, max_discount_inr, min_order_inr, usage_limit_total, usage_count, per_customer_limit, eligible_areas, valid_until, active, is_demo)
    VALUES
      ('demo-cpn-1', 'FISSO100', 'flat', 100, 100, 699, 500, 42, 1, '["Gandhipuram","RS Puram","Peelamedu"]'::jsonb, NOW() + interval '30 days', TRUE, TRUE),
      ('demo-cpn-2', 'MORNING15', 'percent', 15, 120, 399, 300, 18, 2, '[]'::jsonb, NOW() + interval '14 days', TRUE, TRUE)
    ON CONFLICT (id) DO NOTHING
  `;

  // Banners
  await sql`
    INSERT INTO admin_banners (id, slot, title_en, title_ta, subtitle_en, subtitle_ta, image_url, cta_url, active, sort_order, is_demo)
    VALUES
      ('demo-bnr-1', 'hero_promo', 'Early Morning Catch 15% OFF', 'காலை நேர மீன் 15% தள்ளுபடி', 'Chilled 0–4°C delivery across Gandhipuram & RS Puram', 'காந்திபுரம் & ஆர்.எஸ். புரம் விரைவு டெலிவரி', '/images/vanjaram.webp', '/#offers', TRUE, 1, TRUE),
      ('demo-bnr-2', 'dam_special', 'Fresh Dam Fish Weekend', 'வாரம் முழுவதும் புதிய டேம் மீன்', 'Rohu, Catla & Murrel cleaned to order', 'ரோகு, கட்லா & விரால் சுத்தமாக வெட்டப்பட்டது', '/images/dam-fish.webp', '/#categories', TRUE, 2, TRUE)
    ON CONFLICT (id) DO NOTHING
  `;

  // Reviews (linked to delivered order demo-ord-1 gets verified badge!)
  await sql`
    INSERT INTO admin_reviews (id, shop_id, shop_name, order_id, customer_name, rating, comment, flagged, flag_reason, hidden, is_demo)
    VALUES
      ('demo-rev-1', 'demo-shop-gandhipuram', 'Kovai Sea Fresh', 'demo-ord-1', 'Aravind Kumar', 5, 'Super fresh Vanjaram steaks, zero smell and ice packed!', FALSE, NULL, FALSE, TRUE),
      ('demo-rev-2', 'demo-shop-peelamedu', 'Peelamedu Harbour Fish', NULL, 'Anonymous User', 1, 'Spam promo link check this site', TRUE, 'Suspected spam review', FALSE, TRUE)
    ON CONFLICT (id) DO NOTHING
  `;

  // Alerts
  await sql`
    INSERT INTO admin_alerts (id, severity, category, title, detail, status, is_demo)
    VALUES
      ('demo-alr-1', 'critical', 'payment', 'Failed payment spike (Peelamedu)', '3 Razorpay attempts failed in last 30 mins.', 'open', TRUE),
      ('demo-alr-2', 'warning', 'shop_offline', 'Peelamedu Harbour Fish went offline', 'Shop closed during morning operating window (6 AM–2 PM).', 'open', TRUE),
      ('demo-alr-3', 'warning', 'cancellation', 'High cancellation rate: Race Course Coastal Cut', '14.2% cancellations exceeds 12% threshold.', 'acknowledged', TRUE)
    ON CONFLICT (id) DO NOTHING
  `;

  // Sample Webhook Event
  await sql`
    INSERT INTO payment_webhook_events (webhook_event_id, provider, event_type, signature_valid, order_id, amount_paise, status, payload)
    VALUES
      ('evt_demo_captured_9001', 'razorpay', 'payment.captured', TRUE, 'demo-ord-1', 92000, 'processed', '{"demo":true}'::jsonb)
    ON CONFLICT (webhook_event_id) DO NOTHING
  `;

  return {
    seeded: {
      shops: shops.length,
      customers: customers.length,
      orders: orders.length,
      catalogue: catalogue.length,
    },
  };
}
