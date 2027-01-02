import { NextResponse } from "next/server";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";
import { ensureCommerceV3Schema } from "@/lib/commerce-v3-db";
import { getDeliverySecretsStatus } from "@/lib/delivery-server";
import { getNeonScaleCounts, isNeonConfigured } from "@/lib/neon-db";
import { getSupabaseAdmin } from "@/lib/supabase-storage";
import { readMarketplace } from "@/lib/marketplace";

function envPresent(...names: string[]): boolean {
  return names.some((n) => Boolean((process.env[n] || "").trim()));
}

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "settings", "view");
  if (!auth.ok) return auth.response;

  await Promise.all([ensureAdminSchema(), ensureCommerceV3Schema()]);
  const sql = getAdminSql();

  const dbStart = Date.now();
  let dbHealthy = false;
  let dbError: string | null = null;
  let dbLatencyMs = 0;

  let openAlertsCount = 0;
  let pendingOrdersCount = 0;
  let failedWebhooksCount = 0;
  let maintenanceMode = false;
  let deliveryNetworkEnabled = false;
  let tablesPresent: Record<string, boolean> = {};

  try {
    await sql`SELECT 1 AS ok`;
    dbHealthy = true;
    dbLatencyMs = Date.now() - dbStart;

    const [tableRows, flagRows, alertRows, orderRows, whRows] = await Promise.all([
      sql`
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name IN (
            'marketplace_categories',
            'marketplace_subcategories',
            'shop_enabled_categories',
            'shop_collections',
            'shop_ad_events',
            'platform_locations',
            'shop_acquisition_leads',
            'app_feature_flags',
            'admin_audit_logs'
          )
      `,
      sql`
        SELECT key, enabled_global
        FROM app_feature_flags
        WHERE key IN ('maintenance_mode', 'fissofish_delivery_network')
      `,
      sql`SELECT COUNT(*)::int AS cnt FROM admin_alerts WHERE status = 'open'`.catch(() => [{ cnt: 0 }]),
      sql`SELECT COUNT(*)::int AS cnt FROM admin_orders WHERE status IN ('Pending', 'Placed', 'New') AND is_demo = FALSE`.catch(() => [{ cnt: 0 }]),
      sql`SELECT COUNT(*)::int AS cnt FROM payment_webhook_events WHERE status = 'failed'`.catch(() => [{ cnt: 0 }]),
    ]);

    const foundSet = new Set(tableRows.map((r) => String(r.table_name)));
    tablesPresent = {
      marketplace_categories: foundSet.has("marketplace_categories"),
      marketplace_subcategories: foundSet.has("marketplace_subcategories"),
      shop_enabled_categories: foundSet.has("shop_enabled_categories"),
      shop_collections: foundSet.has("shop_collections"),
      shop_ad_events: foundSet.has("shop_ad_events"),
      platform_locations: foundSet.has("platform_locations"),
      shop_acquisition_leads: foundSet.has("shop_acquisition_leads"),
      app_feature_flags: foundSet.has("app_feature_flags"),
      admin_audit_logs: foundSet.has("admin_audit_logs"),
    };

    for (const f of flagRows) {
      if (f.key === "maintenance_mode") maintenanceMode = Boolean(f.enabled_global);
      if (f.key === "fissofish_delivery_network") deliveryNetworkEnabled = Boolean(f.enabled_global);
    }

    openAlertsCount = Number(alertRows[0]?.cnt ?? 0);
    pendingOrdersCount = Number(orderRows[0]?.cnt ?? 0);
    failedWebhooksCount = Number(whRows[0]?.cnt ?? 0);
  } catch (err) {
    dbHealthy = false;
    dbLatencyMs = Date.now() - dbStart;
    dbError = err instanceof Error ? err.message.slice(0, 120) : "Database ping failed";
  }

  const [neonCounts, marketState] = await Promise.all([
    isNeonConfigured() ? getNeonScaleCounts().catch(() => null) : Promise.resolve(null),
    readMarketplace().catch(() => null),
  ]);

  const deliverySecrets = getDeliverySecretsStatus();
  const storageBackend = getSupabaseAdmin()
    ? "supabase"
    : isNeonConfigured()
    ? "neon-postgres"
    : "local";

  return NextResponse.json(
    {
      checkedAt: new Date().toISOString(),
      overallStatus: dbHealthy ? (failedWebhooksCount > 0 || openAlertsCount > 5 ? "degraded" : "healthy") : "down",
      database: {
        healthy: dbHealthy,
        latencyMs: dbLatencyMs,
        provider: isNeonConfigured() ? "neon-postgres" : "local-fallback",
        error: dbError,
        stateVersion: neonCounts?.stateVersion ?? null,
        tablesPresent,
      },
      storage: {
        backend: storageBackend,
        mediaAssetsCount: neonCounts?.mediaAssetsCount ?? 0,
        mediaTotalBytes: neonCounts?.mediaTotalBytes ?? 0,
      },
      operations: {
        activeShops: marketState ? marketState.shops.filter((s) => s.status === "active" && !s.isDemo).length : 0,
        liveProducts: marketState ? marketState.products.length : 0,
        pendingOrdersCount,
        openAlertsCount,
        failedWebhooksCount,
        maintenanceMode,
        deliveryNetworkEnabled,
      },
      integrations: {
        razorpayConfigured: envPresent("RAZORPAY_KEY_ID") && envPresent("RAZORPAY_KEY_SECRET"),
        razorpayWebhookConfigured: envPresent("RAZORPAY_WEBHOOK_SECRET"),
        emailResendConfigured: envPresent("RESEND_API_KEY"),
        emailSmtpConfigured: envPresent("SMTP_HOST", "SMTP_USER"),
        smsOtpConfigured: envPresent("FAST2SMS_API_KEY", "MSG91_AUTH_KEY", "TWILIO_ACCOUNT_SID"),
        whatsappConfigured: envPresent("WHATSAPP_TOKEN", "META_WHATSAPP_TOKEN"),
        webPushVapidConfigured: envPresent("VAPID_PUBLIC_KEY", "NEXT_PUBLIC_VAPID_PUBLIC_KEY") && envPresent("VAPID_PRIVATE_KEY"),
        googleMapsClientConfigured: deliverySecrets.hasGoogleMapsClientKey,
        googleMapsServerConfigured: deliverySecrets.hasGoogleMapsServerKey,
        porterConfigured: deliverySecrets.hasPorterKey,
        ga4Configured: envPresent("NEXT_PUBLIC_GA_MEASUREMENT_ID"),
      },
      ai: {
        mode: "deterministic-ts-sql",
        externalLlmConfigured: envPresent("OPENAI_API_KEY", "GEMINI_API_KEY", "ANTHROPIC_API_KEY"),
        monthlyCostEstimateInr: 0,
        piiEgress: "none",
      },
      crons: {
        planLimit: 2,
        configured: ["cron-expiry", "daily-offers"],
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "settings", "update");
  if (!auth.ok) return auth.response;

  await ensureCommerceV3Schema();
  const sql = getAdminSql();
  const body = (await request.json()) as {
    flagKey?: "maintenance_mode" | "fissofish_delivery_network";
    enabled?: boolean;
  };

  if (body.flagKey !== "maintenance_mode" && body.flagKey !== "fissofish_delivery_network") {
    return NextResponse.json({ error: "Invalid operational flag key." }, { status: 400 });
  }

  const label =
    body.flagKey === "maintenance_mode"
      ? "Maintenance Mode"
      : "FissoFish Central Delivery Network";
  const desc =
    body.flagKey === "maintenance_mode"
      ? "Shows customer maintenance notice while keeping /admin access available."
      : "Enables /delivery rider portal once verified delivery personnel & SOPs are live.";
  const nextVal = Boolean(body.enabled);

  await sql`
    INSERT INTO app_feature_flags (key, label, enabled_global, description, updated_at, updated_by)
    VALUES (${body.flagKey}, ${label}, ${nextVal}, ${desc}, NOW(), ${auth.user.email})
    ON CONFLICT (key) DO UPDATE
      SET enabled_global = EXCLUDED.enabled_global,
          updated_at = NOW(),
          updated_by = EXCLUDED.updated_by
  `;

  await writeAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: `system_flag_${body.flagKey}`,
    resource: "settings",
    entityId: body.flagKey,
    newValue: { enabled: nextVal },
    ipAddress: auth.ip,
    userAgent: auth.userAgent,
  });

  return NextResponse.json({ ok: true, flagKey: body.flagKey, enabled: nextVal });
}
