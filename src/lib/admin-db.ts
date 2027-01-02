import { neon } from "@neondatabase/serverless";
import { buildDefaultPermissions, COIMBATORE_CENTER } from "./admin-types";

let adminSchemaReady = false;
let adminSchemaPromise: Promise<void> | null = null;

function getDbUrl(): string {
  const url = (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    ""
  ).trim();
  if (!url) throw new Error("DATABASE_URL is not configured.");
  return url;
}

export function getAdminSql() {
  return neon(getDbUrl());
}

export async function ensureAdminSchema(): Promise<void> {
  if (adminSchemaReady) return;
  if (adminSchemaPromise) return adminSchemaPromise;

  adminSchemaPromise = (async () => {
    const sql = getAdminSql();

    await sql`CREATE EXTENSION IF NOT EXISTS pgcrypto`;
    try {
      await sql`CREATE EXTENSION IF NOT EXISTS pg_trgm`;
    } catch {
      // Optional on restricted plans
    }

    await sql`
      CREATE TABLE IF NOT EXISTS admin_users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        full_name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        active BOOLEAN NOT NULL DEFAULT TRUE,
        totp_secret_enc TEXT,
        totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
        mfa_verified_at TIMESTAMPTZ,
        created_by TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS user_roles (
        user_id TEXT PRIMARY KEY REFERENCES admin_users(id) ON DELETE CASCADE,
        role TEXT NOT NULL CHECK (role IN ('super_admin','admin','ops_manager','customer_care','finance','content_manager')),
        created_by TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS role_permissions (
        role TEXT NOT NULL CHECK (role IN ('super_admin','admin','ops_manager','customer_care','finance','content_manager')),
        resource TEXT NOT NULL,
        can_view BOOLEAN NOT NULL DEFAULT FALSE,
        can_create BOOLEAN NOT NULL DEFAULT FALSE,
        can_update BOOLEAN NOT NULL DEFAULT FALSE,
        can_delete BOOLEAN NOT NULL DEFAULT FALSE,
        can_export BOOLEAN NOT NULL DEFAULT FALSE,
        can_unmask_pii BOOLEAN NOT NULL DEFAULT FALSE,
        PRIMARY KEY (role, resource)
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS admin_sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
        aal TEXT NOT NULL DEFAULT 'aal1' CHECK (aal IN ('aal1','aal2')),
        read_only_support BOOLEAN NOT NULL DEFAULT FALSE,
        ip_address TEXT,
        user_agent TEXT,
        last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expires_at TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_admin_sessions_user ON admin_sessions (user_id)`;

    await sql`
      CREATE TABLE IF NOT EXISTS admin_login_attempts (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL,
        ip_address TEXT NOT NULL,
        success BOOLEAN NOT NULL DEFAULT FALSE,
        reason TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_admin_login_attempts_lookup ON admin_login_attempts (email, ip_address, created_at DESC)`;

    await sql`
      CREATE TABLE IF NOT EXISTS admin_audit_logs (
        id TEXT PRIMARY KEY,
        actor_user_id TEXT,
        actor_email TEXT,
        actor_role TEXT,
        action TEXT NOT NULL,
        resource TEXT NOT NULL,
        entity_id TEXT,
        old_value JSONB,
        new_value JSONB,
        reason TEXT,
        ip_address TEXT,
        user_agent TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_admin_audit_created ON admin_audit_logs (created_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_admin_audit_actor ON admin_audit_logs (actor_user_id, created_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_admin_audit_resource ON admin_audit_logs (resource, action, created_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_admin_audit_entity ON admin_audit_logs (entity_id)`;

    await sql`
      CREATE OR REPLACE FUNCTION prevent_admin_audit_mutation()
      RETURNS TRIGGER AS $$
      BEGIN
        RAISE EXCEPTION 'admin_audit_logs is strictly immutable — UPDATE and DELETE are forbidden.';
      END;
      $$ LANGUAGE plpgsql
    `;
    await sql`DROP TRIGGER IF EXISTS trg_immutable_admin_audit_logs ON admin_audit_logs`;
    await sql`
      CREATE TRIGGER trg_immutable_admin_audit_logs
      BEFORE UPDATE OR DELETE ON admin_audit_logs
      FOR EACH ROW EXECUTE FUNCTION prevent_admin_audit_mutation()
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS admin_ops_shops (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL,
        name TEXT NOT NULL,
        owner_name TEXT,
        owner_phone TEXT,
        area TEXT NOT NULL DEFAULT '',
        city TEXT NOT NULL DEFAULT '',
        pincode TEXT NOT NULL DEFAULT '',
        address TEXT,
        lat DOUBLE PRECISION,
        lng DOUBLE PRECISION,
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','suspended','rejected','info_requested')),
        subscription_status TEXT NOT NULL DEFAULT 'trialing',
        rating DOUBLE PRECISION NOT NULL DEFAULT 4.5,
        total_orders INT NOT NULL DEFAULT 0,
        revenue_inr DOUBLE PRECISION NOT NULL DEFAULT 0,
        avg_prep_mins INT NOT NULL DEFAULT 22,
        cancellation_rate DOUBLE PRECISION NOT NULL DEFAULT 1.5,
        fssai_number TEXT,
        kyc_docs JSONB NOT NULL DEFAULT '[]'::jsonb,
        notes JSONB NOT NULL DEFAULT '[]'::jsonb,
        is_demo BOOLEAN NOT NULL DEFAULT FALSE,
        is_online BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_admin_shops_status ON admin_ops_shops (status, is_demo, created_at DESC)`;

    await sql`
      CREATE TABLE IF NOT EXISTS admin_ops_orders (
        id TEXT PRIMARY KEY,
        invoice_number TEXT NOT NULL,
        shop_id TEXT NOT NULL,
        shop_name TEXT NOT NULL,
        customer_id TEXT,
        customer_name TEXT NOT NULL,
        customer_phone_10 TEXT NOT NULL,
        street_address TEXT,
        area TEXT NOT NULL DEFAULT 'Gandhipuram',
        pincode TEXT NOT NULL DEFAULT '641012',
        order_status TEXT NOT NULL DEFAULT 'placed',
        payment_status TEXT NOT NULL DEFAULT 'pending',
        payment_method TEXT NOT NULL DEFAULT 'UPI',
        grand_total DOUBLE PRECISION NOT NULL DEFAULT 0,
        platform_fee DOUBLE PRECISION NOT NULL DEFAULT 0,
        delivery_fee DOUBLE PRECISION NOT NULL DEFAULT 0,
        eta_mins INT NOT NULL DEFAULT 35,
        actual_delivery_mins INT,
        items JSONB NOT NULL DEFAULT '[]'::jsonb,
        weight_history JSONB NOT NULL DEFAULT '[]'::jsonb,
        timeline JSONB NOT NULL DEFAULT '[]'::jsonb,
        sealed_parcel_url TEXT,
        rider_name TEXT,
        rider_phone TEXT,
        rider_provider TEXT,
        is_late BOOLEAN NOT NULL DEFAULT FALSE,
        is_stuck BOOLEAN NOT NULL DEFAULT FALSE,
        is_disputed BOOLEAN NOT NULL DEFAULT FALSE,
        flagged BOOLEAN NOT NULL DEFAULT FALSE,
        cancel_reason TEXT,
        notes JSONB NOT NULL DEFAULT '[]'::jsonb,
        assigned_support_to TEXT,
        is_demo BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_admin_orders_shop ON admin_ops_orders (shop_id, created_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_admin_orders_status ON admin_ops_orders (order_status, payment_status, is_demo, created_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_admin_orders_customer ON admin_ops_orders (customer_id, customer_phone_10)`;

    await sql`
      CREATE TABLE IF NOT EXISTS admin_customers (
        id TEXT PRIMARY KEY,
        full_name TEXT NOT NULL,
        phone_10 TEXT NOT NULL,
        email TEXT,
        area TEXT NOT NULL DEFAULT 'Gandhipuram',
        pincode TEXT NOT NULL DEFAULT '641012',
        street_address TEXT,
        saved_addresses JSONB NOT NULL DEFAULT '[]'::jsonb,
        total_orders INT NOT NULL DEFAULT 0,
        total_spent DOUBLE PRECISION NOT NULL DEFAULT 0,
        blocked BOOLEAN NOT NULL DEFAULT FALSE,
        block_reason TEXT,
        delete_requested BOOLEAN NOT NULL DEFAULT FALSE,
        delete_status TEXT,
        marketing_consent BOOLEAN NOT NULL DEFAULT FALSE,
        consent_timestamp TIMESTAMPTZ,
        consent_source TEXT,
        is_demo BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_admin_customers_phone ON admin_customers (phone_10, is_demo)`;

    await sql`
      CREATE TABLE IF NOT EXISTS admin_catalogue_items (
        id TEXT PRIMARY KEY,
        name_en TEXT NOT NULL,
        name_ta TEXT NOT NULL,
        category TEXT NOT NULL CHECK (category IN ('Dam','Sea','Shellfish','Marinated')),
        photo_url TEXT,
        cut_styles JSONB NOT NULL DEFAULT '["Curry Cut","Fry Slices","Whole Cleaned"]'::jsonb,
        net_yield_pct INT NOT NULL DEFAULT 72,
        protein_g DOUBLE PRECISION NOT NULL DEFAULT 20,
        calories DOUBLE PRECISION NOT NULL DEFAULT 120,
        omega3_g DOUBLE PRECISION NOT NULL DEFAULT 1.1,
        nutrition_source TEXT NOT NULL DEFAULT 'IFCT 2017 (NIN Hyderabad)',
        nutrition_verified_date TEXT NOT NULL DEFAULT '2026-01-15',
        approval_status TEXT NOT NULL DEFAULT 'approved' CHECK (approval_status IN ('pending','approved','rejected')),
        submitted_by_shop_id TEXT,
        submitted_by_shop_name TEXT,
        reject_reason TEXT,
        is_demo BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_admin_catalogue_status ON admin_catalogue_items (approval_status, category)`;

    await sql`
      CREATE TABLE IF NOT EXISTS admin_plans (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        price_inr DOUBLE PRECISION NOT NULL,
        billing_cycle TEXT NOT NULL DEFAULT 'monthly',
        trial_days INT NOT NULL DEFAULT 7,
        features JSONB NOT NULL DEFAULT '[]'::jsonb,
        active BOOLEAN NOT NULL DEFAULT TRUE,
        commission_pct DOUBLE PRECISION NOT NULL DEFAULT 8,
        max_products INT NOT NULL DEFAULT 50,
        badge_label TEXT,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`ALTER TABLE admin_plans ADD COLUMN IF NOT EXISTS commission_pct DOUBLE PRECISION NOT NULL DEFAULT 8`;
    await sql`ALTER TABLE admin_plans ADD COLUMN IF NOT EXISTS max_products INT NOT NULL DEFAULT 50`;
    await sql`ALTER TABLE admin_plans ADD COLUMN IF NOT EXISTS badge_label TEXT`;

    await sql`
      CREATE TABLE IF NOT EXISTS admin_subscriptions (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL,
        shop_name TEXT NOT NULL,
        plan_id TEXT NOT NULL,
        plan_name TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('active','trialing','past_due','cancelled')),
        amount_inr DOUBLE PRECISION NOT NULL,
        renewal_date TIMESTAMPTZ,
        payment_ref TEXT,
        notes TEXT,
        billing_cycle TEXT NOT NULL DEFAULT 'monthly',
        is_demo BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`ALTER TABLE admin_subscriptions ADD COLUMN IF NOT EXISTS payment_ref TEXT`;
    await sql`ALTER TABLE admin_subscriptions ADD COLUMN IF NOT EXISTS notes TEXT`;
    await sql`ALTER TABLE admin_subscriptions ADD COLUMN IF NOT EXISTS billing_cycle TEXT NOT NULL DEFAULT 'monthly'`;
    await sql`ALTER TABLE admin_subscriptions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`;

    // Seed Swiggy-style partner subscription plans idempotently if empty
    const planCountRows = await sql`SELECT COUNT(*)::int AS cnt FROM admin_plans`;
    if (Number(planCountRows[0]?.cnt || 0) === 0) {
      await sql`
        INSERT INTO admin_plans (id, name, price_inr, billing_cycle, trial_days, commission_pct, max_products, badge_label, features, active)
        VALUES
          ('plan-starter', 'Starter', 0, 'monthly', 30, 12, 25, 'Free Start', '["Up to 25 fish items","WhatsApp & PDF billing","Walk-in POS billing","Standard support"]'::jsonb, TRUE),
          ('plan-growth', 'Growth', 999, 'monthly', 14, 8, 100, 'Most Popular', '["Up to 100 fish items","Delivery + Self-Pickup slots","Tomorrow Pre-Order Tokens","Offer Poster Studio & Analytics","Priority WhatsApp Alerts"]'::jsonb, TRUE),
          ('plan-pro', 'Pro Unlimited', 1999, 'monthly', 7, 5, 9999, 'Lowest Commission', '["Unlimited fish items","Lowest 5% platform commission","Featured top storefront ranking","3PL Bike Dispatch (Porter/Rapido)","Multi-staff & Rider accounts","Dedicated account support"]'::jsonb, TRUE)
        ON CONFLICT (id) DO NOTHING
      `;
    }

    await sql`
      CREATE TABLE IF NOT EXISTS payment_webhook_events (
        webhook_event_id TEXT PRIMARY KEY,
        provider TEXT NOT NULL DEFAULT 'razorpay',
        event_type TEXT NOT NULL,
        signature_valid BOOLEAN NOT NULL DEFAULT FALSE,
        order_id TEXT,
        amount_paise BIGINT,
        status TEXT NOT NULL DEFAULT 'processed',
        payload JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_webhook_events_created ON payment_webhook_events (created_at DESC)`;

    await sql`
      CREATE TABLE IF NOT EXISTS admin_refund_requests (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL,
        invoice_number TEXT NOT NULL,
        shop_id TEXT,
        shop_name TEXT NOT NULL,
        customer_name TEXT NOT NULL,
        amount_inr DOUBLE PRECISION NOT NULL,
        reason TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','processed')),
        requested_by TEXT,
        decided_by TEXT,
        decision_note TEXT,
        is_demo BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`ALTER TABLE admin_refund_requests ADD COLUMN IF NOT EXISTS shop_id TEXT`;
    await sql`CREATE INDEX IF NOT EXISTS idx_admin_refunds_shop_id ON admin_refund_requests (shop_id, status)`;

    await sql`
      CREATE TABLE IF NOT EXISTS admin_payouts (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL,
        shop_name TEXT NOT NULL,
        period_label TEXT NOT NULL,
        gross_gmv DOUBLE PRECISION NOT NULL,
        commission_inr DOUBLE PRECISION NOT NULL,
        net_payout_inr DOUBLE PRECISION NOT NULL,
        status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','approved','paid','hold')),
        utr_ref TEXT,
        is_demo BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS admin_delivery_zones (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL,
        shop_name TEXT NOT NULL,
        area_name TEXT NOT NULL,
        pincode TEXT NOT NULL,
        radius_km DOUBLE PRECISION NOT NULL DEFAULT 6,
        base_fee_inr DOUBLE PRECISION NOT NULL DEFAULT 30,
        per_km_fee_inr DOUBLE PRECISION NOT NULL DEFAULT 8,
        free_above_inr DOUBLE PRECISION NOT NULL DEFAULT 799,
        own_rider_name TEXT,
        own_rider_phone TEXT,
        fallback_provider TEXT NOT NULL DEFAULT 'PORTER_2W',
        active BOOLEAN NOT NULL DEFAULT TRUE,
        is_demo BOOLEAN NOT NULL DEFAULT FALSE
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS admin_active_deliveries (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL,
        invoice_number TEXT NOT NULL,
        shop_name TEXT NOT NULL,
        pickup_lat DOUBLE PRECISION NOT NULL,
        pickup_lng DOUBLE PRECISION NOT NULL,
        drop_lat DOUBLE PRECISION NOT NULL,
        drop_lng DOUBLE PRECISION NOT NULL,
        area TEXT NOT NULL,
        provider TEXT NOT NULL,
        rider_name TEXT,
        rider_phone TEXT,
        status TEXT NOT NULL,
        eta_mins INT NOT NULL DEFAULT 25,
        is_demo BOOLEAN NOT NULL DEFAULT FALSE,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS admin_support_tickets (
        id TEXT PRIMARY KEY,
        order_id TEXT,
        invoice_number TEXT,
        shop_name TEXT,
        customer_id TEXT,
        customer_name TEXT NOT NULL,
        customer_phone_10 TEXT,
        subject TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'freshness',
        priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')),
        status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved')),
        sla_due_at TIMESTAMPTZ NOT NULL,
        csat_score INT,
        notes JSONB NOT NULL DEFAULT '[]'::jsonb,
        assigned_to TEXT,
        is_demo BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_admin_tickets_status ON admin_support_tickets (status, sla_due_at)`;

    await sql`
      CREATE TABLE IF NOT EXISTS admin_canned_replies (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        language TEXT NOT NULL CHECK (language IN ('en','ta')),
        body TEXT NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS admin_coupons (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        discount_type TEXT NOT NULL CHECK (discount_type IN ('flat','percent')),
        discount_value DOUBLE PRECISION NOT NULL,
        max_discount_inr DOUBLE PRECISION,
        min_order_inr DOUBLE PRECISION NOT NULL DEFAULT 0,
        usage_limit_total INT NOT NULL DEFAULT 500,
        usage_count INT NOT NULL DEFAULT 0,
        per_customer_limit INT NOT NULL DEFAULT 1,
        eligible_areas JSONB NOT NULL DEFAULT '[]'::jsonb,
        eligible_shop_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
        valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        valid_until TIMESTAMPTZ NOT NULL,
        active BOOLEAN NOT NULL DEFAULT TRUE,
        is_demo BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS admin_coupon_redemptions (
        id TEXT PRIMARY KEY,
        coupon_id TEXT NOT NULL REFERENCES admin_coupons(id) ON DELETE CASCADE,
        code TEXT NOT NULL,
        order_id TEXT NOT NULL,
        customer_phone_10 TEXT NOT NULL,
        discount_applied DOUBLE PRECISION NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (coupon_id, order_id)
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS admin_banners (
        id TEXT PRIMARY KEY,
        slot TEXT NOT NULL,
        title_en TEXT NOT NULL,
        title_ta TEXT NOT NULL,
        subtitle_en TEXT,
        subtitle_ta TEXT,
        image_url TEXT,
        cta_url TEXT,
        active BOOLEAN NOT NULL DEFAULT TRUE,
        sort_order INT NOT NULL DEFAULT 0,
        is_demo BOOLEAN NOT NULL DEFAULT FALSE,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS admin_broadcasts (
        id TEXT PRIMARY KEY,
        channel TEXT NOT NULL CHECK (channel IN ('push','sms','whatsapp')),
        title TEXT NOT NULL,
        body_en TEXT NOT NULL,
        body_ta TEXT,
        target_area TEXT,
        consented_count INT NOT NULL DEFAULT 0,
        excluded_unconsented_count INT NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'sent_preview',
        created_by TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS admin_reviews (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL,
        shop_name TEXT NOT NULL,
        order_id TEXT,
        customer_name TEXT NOT NULL,
        rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
        comment TEXT NOT NULL,
        flagged BOOLEAN NOT NULL DEFAULT FALSE,
        flag_reason TEXT,
        hidden BOOLEAN NOT NULL DEFAULT FALSE,
        hide_reason TEXT,
        is_demo BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS admin_alerts (
        id TEXT PRIMARY KEY,
        severity TEXT NOT NULL CHECK (severity IN ('info','warning','critical')),
        category TEXT NOT NULL CHECK (category IN ('payment','cancellation','shop_offline','support','security')),
        title TEXT NOT NULL,
        detail TEXT,
        status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','acknowledged','resolved')),
        assigned_to TEXT,
        is_demo BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_admin_alerts_status ON admin_alerts (status, severity, created_at DESC)`;

    await sql`
      CREATE TABLE IF NOT EXISTS admin_settings (
        key TEXT PRIMARY KEY,
        value JSONB NOT NULL,
        updated_by TEXT,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    // Seed least-privilege role_permissions (idempotent)
    const permCountRows = await sql`SELECT COUNT(*)::int AS c FROM role_permissions`;
    if (Number(permCountRows[0]?.c || 0) === 0) {
      const defaults = buildDefaultPermissions();
      for (const p of defaults) {
        await sql`
          INSERT INTO role_permissions (role, resource, can_view, can_create, can_update, can_delete, can_export, can_unmask_pii)
          VALUES (${p.role}, ${p.resource}, ${p.can_view}, ${p.can_create}, ${p.can_update}, ${p.can_delete}, ${p.can_export}, ${p.can_unmask_pii})
          ON CONFLICT (role, resource) DO NOTHING
        `;
      }
    }

    // Seed default platform settings (idempotent)
    const defaultSettings: Record<string, unknown> = {
      platform_fees: {
        globalCommissionPct: 8,
        damFishCommissionPct: 7,
        seaFishCommissionPct: 9,
        customerPlatformFeeInr: 6,
        gstPct: 0,
        packagingGstPct: 5,
      },
      service_areas: [
        { name: "Gandhipuram", city: "Coimbatore", pincode: "641012", lat: COIMBATORE_CENTER.lat, lng: COIMBATORE_CENTER.lng, active: true },
        { name: "RS Puram", city: "Coimbatore", pincode: "641002", lat: 11.0082, lng: 76.9496, active: true },
        { name: "Peelamedu", city: "Coimbatore", pincode: "641004", lat: 11.0289, lng: 77.0029, active: true },
        { name: "Saibaba Colony", city: "Coimbatore", pincode: "641011", lat: 11.0273, lng: 76.9465, active: true },
        { name: "Race Course", city: "Coimbatore", pincode: "641018", lat: 11.0018, lng: 76.9762, active: true },
      ],
      feature_flags: {
        enableRazorpayLinks: true,
        enablePorterAutoDispatch: true,
        enablePreOrderMorningSlots: true,
        enableWalletCashback: true,
        requireFssaiForApproval: true,
        strictMarketingConsent: true,
      },
      maintenance_mode: {
        enabled: false,
        bannerMessage: "Scheduled platform upgrade in progress. /admin remains accessible.",
      },
      session_security: {
        idleWarnMinutes: 20,
        idleLogoutMinutes: 30,
        maxFailedLogins: 5,
        lockoutMinutes: 15,
      },
      alert_thresholds: {
        failedPaymentSpikeCount: 5,
        shopCancelRatePct: 12,
        stuckOrderMinutes: 45,
        supportSpikeCount: 8,
      },
    };
    for (const [key, val] of Object.entries(defaultSettings)) {
      await sql`
        INSERT INTO admin_settings (key, value, updated_by)
        VALUES (${key}, ${JSON.stringify(val)}::jsonb, 'system')
        ON CONFLICT (key) DO NOTHING
      `;
    }

    // Seed Tamil + English canned replies (idempotent)
    const cannedCount = await sql`SELECT COUNT(*)::int AS c FROM admin_canned_replies`;
    if (Number(cannedCount[0]?.c || 0) === 0) {
      const replies = [
        {
          id: "cr-en-delay",
          title: "Delivery Delay Apology",
          language: "en",
          body: "Hello! Your Fisso fresh catch is packed chilled and on its way. We apologize for the brief delay and are tracking it closely.",
        },
        {
          id: "cr-ta-delay",
          title: "டெலிவரி தாமதம் (Tamil)",
          language: "ta",
          body: "வணக்கம்! உங்கள் Fisso புதிய மீன் ஐஸ் பேக் செய்து அனுப்பப்பட்டுள்ளது. சிறிய தாமதத்திற்கு வருந்துகிறோம், உடனே உங்கள் வீட்டிற்கு வரும்.",
        },
        {
          id: "cr-en-refund",
          title: "Refund Approved",
          language: "en",
          body: "We have approved your freshness refund request. It will reflect in your original payment method within 3–5 business days.",
        },
        {
          id: "cr-ta-refund",
          title: "பணம் திரும்ப (Tamil)",
          language: "ta",
          body: "உங்கள் Fisso பணம் திரும்பக் கோரிக்கை ஏற்கப்பட்டது. 3 முதல் 5 வேலை நாட்களில் உங்கள் கணக்கில் வரவு வைக்கப்படும்.",
        },
      ];
      for (const r of replies) {
        await sql`
          INSERT INTO admin_canned_replies (id, title, language, body)
          VALUES (${r.id}, ${r.title}, ${r.language}, ${r.body})
          ON CONFLICT (id) DO NOTHING
        `;
      }
    }

    // Seed baseline subscription plans (idempotent)
    const planCount = await sql`SELECT COUNT(*)::int AS c FROM admin_plans`;
    if (Number(planCount[0]?.c || 0) === 0) {
      const plans = [
        { id: "starter", name: "Starter", price: 499, cycle: "monthly", trial: 14, features: ["QR storefront", "Daily rates board", "Basic analytics"] },
        { id: "professional", name: "Professional", price: 999, cycle: "monthly", trial: 14, features: ["Everything in Starter", "Order & dispatch board", "UPI & Razorpay billing", "1 TV screen"] },
        { id: "elite", name: "Elite", price: 1999, cycle: "monthly", trial: 7, features: ["Everything in Professional", "Multi-branch & staff roles", "Automated Porter/3PL", "Priority SLA support"] },
      ];
      for (const p of plans) {
        await sql`
          INSERT INTO admin_plans (id, name, price_inr, billing_cycle, trial_days, features)
          VALUES (${p.id}, ${p.name}, ${p.price}, ${p.cycle}, ${p.trial}, ${JSON.stringify(p.features)}::jsonb)
          ON CONFLICT (id) DO NOTHING
        `;
      }
    }

    adminSchemaReady = true;
  })().finally(() => {
    adminSchemaPromise = null;
  });

  return adminSchemaPromise;
}
