import crypto from "node:crypto";
import { ensureAdminSchema, getAdminSql } from "./admin-db";
import { readMarketplace } from "./marketplace";
import { LIVE_SITE_URL } from "./marketplace-types";
import { ensureNeonSchema, getSql, isNeonConfigured, saveNeonMessage } from "./neon-db";
import { resolveServerSecret } from "./server-secrets";
import { escapeHtml } from "./sanitize";

function getUnsubSecret(): string {
  return resolveServerSecret("email-unsubscribe", [
    process.env.CUSTOMER_SESSION_SECRET,
    process.env.DATABASE_URL,
  ]);
}

export function signUnsubscribeToken(email: string): string {
  const clean = email.trim().toLowerCase();
  return crypto
    .createHmac("sha256", getUnsubSecret())
    .update(`unsub:${clean}`)
    .digest("base64url");
}

export function verifyUnsubscribeToken(email: string, token: string): boolean {
  if (!email || !token) return false;
  const expected = signUnsubscribeToken(email);
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function buildUnsubscribeUrl(email: string): string {
  const clean = email.trim().toLowerCase();
  const t = signUnsubscribeToken(clean);
  return `${LIVE_SITE_URL}/api/messaging/unsubscribe?email=${encodeURIComponent(clean)}&t=${encodeURIComponent(t)}`;
}

export function getIstDateIso(now = new Date()): string {
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

export interface OfferEmailCampaignSummary {
  ok: boolean;
  dryRun: boolean;
  campaignKey: string;
  eligibleCount: number;
  alreadySentCount: number;
  sentCount: number;
  failedCount: number;
  activeOffersCount: number;
  activeCouponsCount: number;
  activeShopsCount: number;
  domainWarning?: string;
  error?: string;
}

export async function runAutomatedOfferEmailCampaign(options?: {
  campaignKey?: string;
  dryRun?: boolean;
  limit?: number;
  customHeadline?: string;
  customMessage?: string;
}): Promise<OfferEmailCampaignSummary> {
  const campaignKey = options?.campaignKey || `daily_offers_${getIstDateIso()}`;
  const dryRun = Boolean(options?.dryRun);
  const maxBatch = Math.max(1, Math.min(200, Number(options?.limit || 50)));

  if (!isNeonConfigured()) {
    return {
      ok: false,
      dryRun,
      campaignKey,
      eligibleCount: 0,
      alreadySentCount: 0,
      sentCount: 0,
      failedCount: 0,
      activeOffersCount: 0,
      activeCouponsCount: 0,
      activeShopsCount: 0,
      error: "Database is not configured.",
    };
  }

  await ensureNeonSchema();
  await ensureAdminSchema().catch(() => {});
  const sql = getSql();
  const mp = await readMarketplace();

  const liveShops = mp.shops.filter((s) => s.status === "active" && !s.isDemo);
  const liveShopIds = new Set(liveShops.map((s) => s.id));
  const activeOffers = mp.offers.filter((o) => o.active && liveShopIds.has(o.shopId)).slice(0, 6);

  let activeCoupons: Array<{ code: string; discount_type: string; discount_value: number; min_order_inr: number }> = [];
  try {
    const adminSql = getAdminSql();
    const rows = await adminSql`
      SELECT code, discount_type, discount_value, min_order_inr
      FROM admin_coupons
      WHERE active = TRUE AND is_demo = FALSE AND valid_until > NOW()
      ORDER BY created_at DESC
      LIMIT 4
    `;
    activeCoupons = rows.map((r) => ({
      code: String(r.code),
      discount_type: String(r.discount_type),
      discount_value: Number(r.discount_value || 0),
      min_order_inr: Number(r.min_order_inr || 0),
    }));
  } catch {
    // Optional admin_coupons query
  }

  // Strict DPDP consent filter: ONLY opted-in, non-unsubscribed customers with a valid email
  const optedRows = await sql`
    SELECT LOWER(email) AS email, full_name
    FROM fv_customers
    WHERE email IS NOT NULL
      AND email LIKE '%@%'
      AND marketing_consent = TRUE
      AND email_unsubscribed = FALSE
    ORDER BY updated_at DESC
    LIMIT 500
  `;

  // Deduplicate by lowercase email
  const uniqueRecipients = new Map<string, string>();
  for (const r of optedRows as Array<Record<string, unknown>>) {
    const em = String(r.email || "").trim().toLowerCase();
    if (em && !uniqueRecipients.has(em)) {
      uniqueRecipients.set(em, String(r.full_name || "Customer").trim());
    }
  }

  // Check already-sent deduplication log for this campaign key
  const sentRows = await sql`
    SELECT LOWER(recipient_email) AS email
    FROM fv_offer_email_logs
    WHERE campaign_key = ${campaignKey}
  `;
  const alreadySentSet = new Set(
    (sentRows as Array<Record<string, unknown>>).map((r) => String(r.email || "").trim().toLowerCase())
  );

  const pendingRecipients = Array.from(uniqueRecipients.entries()).filter(
    ([em]) => !alreadySentSet.has(em)
  );

  if (dryRun) {
    return {
      ok: true,
      dryRun: true,
      campaignKey,
      eligibleCount: pendingRecipients.length,
      alreadySentCount: alreadySentSet.size,
      sentCount: 0,
      failedCount: 0,
      activeOffersCount: activeOffers.length,
      activeCouponsCount: activeCoupons.length,
      activeShopsCount: liveShops.length,
    };
  }

  if (activeOffers.length === 0 && activeCoupons.length === 0 && !options?.customMessage) {
    return {
      ok: true,
      dryRun: false,
      campaignKey,
      eligibleCount: pendingRecipients.length,
      alreadySentCount: alreadySentSet.size,
      sentCount: 0,
      failedCount: 0,
      activeOffersCount: 0,
      activeCouponsCount: 0,
      activeShopsCount: liveShops.length,
      error: "No active offers or coupons to promote today.",
    };
  }

  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (!resendKey) {
    return {
      ok: false,
      dryRun: false,
      campaignKey,
      eligibleCount: pendingRecipients.length,
      alreadySentCount: alreadySentSet.size,
      sentCount: 0,
      failedCount: 0,
      activeOffersCount: activeOffers.length,
      activeCouponsCount: activeCoupons.length,
      activeShopsCount: liveShops.length,
      error: "RESEND_API_KEY is not configured.",
    };
  }

  const from = process.env.RESEND_FROM_EMAIL?.trim() || "FissoFish <onboarding@resend.dev>";
  const headline =
    options?.customHeadline?.trim() || "Today's Fresh Catch & Exclusive Offers on FissoFish";
  const intro =
    options?.customMessage?.trim() ||
    "Fresh morning catch is ready from trusted local Coimbatore shops. Check today's deals before stocks run out!";

  let sentCount = 0;
  let failedCount = 0;
  let domainWarning: string | undefined;

  for (const [email, name] of pendingRecipients.slice(0, maxBatch)) {
    const unsubUrl = buildUnsubscribeUrl(email);

    const offersHtml = activeOffers
      .map((o) => {
        const shop = liveShops.find((s) => s.id === o.shopId);
        const shopUrl = shop ? `${LIVE_SITE_URL}/s/${encodeURIComponent(shop.slug)}` : LIVE_SITE_URL;
        const badge =
          o.discountType === "percent"
            ? `${o.discountValue}% OFF`
            : `₹${o.discountValue} OFF`;
        return `
          <div style="margin:12px 0;padding:14px 16px;border-radius:12px;background:#F8F7F2;border:1px solid #DCE3DD;">
            <div style="font-size:11px;font-weight:800;color:#205651;text-transform:uppercase;">${escapeHtml(badge)} • ${escapeHtml(shop?.name || "FissoFish Partner")}</div>
            <div style="font-size:16px;font-weight:800;color:#102B2E;margin:4px 0;">${escapeHtml(o.title)}</div>
            <div style="font-size:13px;color:#2E4649;">${escapeHtml(o.subtitle)} • Code: <strong>${escapeHtml(o.couponCode)}</strong> (Min ₹${escapeHtml(String(o.minBillAmount))})</div>
            <a href="${escapeHtml(shopUrl)}" style="display:inline-block;margin-top:8px;padding:8px 14px;border-radius:8px;background:#205651;color:#ffffff;font-size:12px;font-weight:700;text-decoration:none;">Order Fresh →</a>
          </div>
        `;
      })
      .join("");

    const couponsHtml = activeCoupons
      .map((c) => {
        const label =
          c.discount_type === "percent"
            ? `${c.discount_value}% OFF`
            : `₹${c.discount_value} OFF`;
        return `<li style="margin:6px 0;font-size:14px;color:#102B2E;"><strong>${escapeHtml(c.code)}</strong> — ${escapeHtml(label)} on orders ₹${escapeHtml(String(c.min_order_inr))}+</li>`;
      })
      .join("");

    const textLines = [
      `Hi ${name},`,
      "",
      headline,
      intro,
      "",
      ...activeOffers.map((o) => `• ${o.title} (${o.couponCode}) — Min ₹${o.minBillAmount}`),
      ...activeCoupons.map((c) => `• Coupon ${c.code} — Min ₹${c.min_order_inr}+`),
      "",
      `Shop now: ${LIVE_SITE_URL}`,
      `Unsubscribe: ${unsubUrl}`,
    ].join("\n");

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #DCE3DD;border-radius:18px;background:#ffffff;">
        <h2 style="color:#102B2E;margin:0 0 6px;">${escapeHtml(headline)}</h2>
        <p style="color:#2E4649;font-size:14px;line-height:1.5;margin:0 0 16px;">Hi ${escapeHtml(name)}, ${escapeHtml(intro)}</p>
        ${offersHtml}
        ${couponsHtml ? `<div style="margin:14px 0;"><p style="font-weight:800;font-size:13px;color:#102B2E;margin:0 0 6px;">Platform Coupons:</p><ul style="padding-left:18px;margin:0;">${couponsHtml}</ul></div>` : ""}
        <div style="margin:20px 0;text-align:center;">
          <a href="${escapeHtml(LIVE_SITE_URL)}" style="display:inline-block;padding:12px 24px;border-radius:12px;background:#102B2E;color:#ffffff;font-size:14px;font-weight:800;text-decoration:none;">Browse Today&apos;s Fresh Catch →</a>
        </div>
        <p style="color:#64748b;font-size:11px;line-height:1.5;margin:18px 0 0;border-top:1px solid #e2e8f0;padding-top:12px;">
          You received this offer because you opted in to FissoFish deal emails.<br/>
          <a href="${escapeHtml(unsubUrl)}" style="color:#205651;font-weight:700;">Unsubscribe in 1 click</a> • FissoFish, Coimbatore
        </p>
      </div>
    `;

    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({
          from,
          to: [email],
          reply_to: "vabnex.innovation@gmail.com",
          subject: headline,
          text: textLines,
          html,
          headers: {
            "List-Unsubscribe": `<${unsubUrl}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        }),
      });
      if (res.ok) {
        sentCount += 1;
        await sql`
          INSERT INTO fv_offer_email_logs (id, campaign_key, recipient_email, status)
          VALUES (${`oe_${crypto.randomUUID()}`}, ${campaignKey}, ${email}, 'sent')
          ON CONFLICT (campaign_key, recipient_email) DO NOTHING
        `;
        await saveNeonMessage({
          id: `msg_offer_${crypto.randomUUID()}`,
          channel: "email",
          direction: "outbound",
          recipientEmail: email,
          recipientName: name,
          body: `${headline} (${campaignKey})`,
          status: "sent",
          provider: "resend",
        }).catch(() => {});
      } else {
        failedCount += 1;
        const errBody = await res.text();
        if (res.status === 403 && /testing emails|own email|verify a domain|not verified/i.test(errBody)) {
          domainWarning =
            "Resend domain is not verified yet, so emails to other customer addresses were blocked. Verify your domain at resend.com/domains and set RESEND_FROM_EMAIL.";
          break;
        }
      }
    } catch {
      failedCount += 1;
    }
  }

  return {
    ok: sentCount > 0 || (failedCount === 0 && !domainWarning),
    dryRun: false,
    campaignKey,
    eligibleCount: pendingRecipients.length,
    alreadySentCount: alreadySentSet.size,
    sentCount,
    failedCount,
    activeOffersCount: activeOffers.length,
    activeCouponsCount: activeCoupons.length,
    activeShopsCount: liveShops.length,
    domainWarning,
  };
}
