import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ensurePartnerOpsSchema, pushAppNotification } from "@/lib/partner-ops-db";
import { getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";
import { readMarketplace } from "@/lib/marketplace";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";
import { escapeHtml } from "@/lib/sanitize";

async function sendPartnerReminderEmail(params: {
  to: string;
  shopName: string;
  title: string;
  badgeText: string;
  message: string;
  planName?: string | null;
  originalPrice?: number | null;
  offerPrice?: number | null;
  discountLabel?: string | null;
  daysLeft?: number | null;
  ctaLabel: string;
}): Promise<{ ok: boolean; domainBlocked?: boolean }> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (!resendKey || !params.to.includes("@")) return { ok: false };
  const from = process.env.RESEND_FROM_EMAIL?.trim() || "FissoFish <onboarding@resend.dev>";
  const priceBlock =
    params.offerPrice !== null && params.offerPrice !== undefined
      ? `<div style="margin:14px 0;padding:14px;border-radius:12px;background:#031628;color:#fff;text-align:center;">
           ${params.planName ? `<div style="font-size:11px;font-weight:700;color:#fbbf24;text-transform:uppercase;margin-bottom:4px;">${escapeHtml(params.planName)}</div>` : ""}
           ${params.originalPrice && params.originalPrice > params.offerPrice ? `<span style="text-decoration:line-through;color:#94a3b8;font-size:15px;margin-right:8px;">₹${escapeHtml(String(params.originalPrice))}</span>` : ""}
           <span style="font-size:28px;font-weight:800;color:#fde047;">₹${escapeHtml(String(params.offerPrice))}</span>
           ${params.discountLabel ? `<div style="font-size:12px;font-weight:700;color:#34d399;margin-top:4px;">${escapeHtml(params.discountLabel)}</div>` : ""}
         </div>`
      : "";
  const daysNote =
    typeof params.daysLeft === "number"
      ? `<p style="font-size:13px;font-weight:700;color:#be123c;margin:0 0 10px;">⏳ ${params.daysLeft <= 0 ? "Your plan has ended — renew now to keep receiving orders!" : `${params.daysLeft} day(s) remaining on your current plan.`}</p>`
      : "";
  const text = [
    `Hi ${params.shopName},`,
    "",
    `[${params.badgeText}] ${params.title}`,
    params.message,
    params.planName ? `Plan: ${params.planName}` : "",
    params.offerPrice !== null && params.offerPrice !== undefined
      ? `Offer Price: ₹${params.offerPrice}${params.originalPrice ? ` (was ₹${params.originalPrice})` : ""}`
      : "",
    typeof params.daysLeft === "number" ? `Days left: ${Math.max(0, params.daysLeft)}` : "",
    "",
    `${params.ctaLabel}: ${LIVE_SITE_URL}/partner`,
  ]
    .filter(Boolean)
    .join("\n");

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
        to: [params.to],
        reply_to: "vabnex.innovation@gmail.com",
        subject: `${params.badgeText}: ${params.title}`,
        text,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:18px;background:#fff;">
            <div style="display:inline-block;padding:4px 10px;border-radius:999px;background:#fef3c7;color:#92400e;font-size:11px;font-weight:800;text-transform:uppercase;margin-bottom:10px;">${escapeHtml(params.badgeText)}</div>
            <h2 style="color:#031628;margin:0 0 8px;">${escapeHtml(params.title)}</h2>
            <p style="color:#334155;font-size:14px;line-height:1.5;margin:0 0 12px;">Hi <strong>${escapeHtml(params.shopName)}</strong>, ${escapeHtml(params.message)}</p>
            ${daysNote}
            ${priceBlock}
            <div style="text-align:center;margin:20px 0;">
              <a href="${escapeHtml(LIVE_SITE_URL)}/partner" style="display:inline-block;padding:12px 24px;border-radius:12px;background:#031628;color:#fff;font-size:14px;font-weight:800;text-decoration:none;">${escapeHtml(params.ctaLabel)} →</a>
            </div>
            <p style="font-size:11px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:12px;margin:16px 0 0;">FissoFish Partner Team • Support: +91 93632 28912</p>
          </div>
        `,
      }),
    });
    if (res.ok) return { ok: true };
    const err = await res.text();
    if (res.status === 403 && /testing emails|own email|verify a domain|not verified/i.test(err)) {
      return { ok: false, domainBlocked: true };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "offers", "view");
  if (!auth.ok) return auth.response;
  await ensurePartnerOpsSchema();
  const sql = getAdminSql();

  const [offers, shops, plans] = await Promise.all([
    sql`SELECT * FROM partner_offers ORDER BY is_active DESC, created_at DESC`,
    sql`
      SELECT id, name, area, owner_phone, plan_type, sub_status, current_period_end,
             next_payment_amount, is_lifetime_access, is_demo
      FROM admin_ops_shops WHERE is_demo = FALSE ORDER BY name ASC
    `,
    sql`SELECT * FROM admin_plans ORDER BY price_inr ASC`,
  ]);

  return NextResponse.json({ offers, shops, plans });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    action?: "create" | "update" | "toggle" | "delete";
    id?: string;
    title?: string;
    message?: string;
    badgeText?: string;
    reminderType?:
      | "offer"
      | "friendly_reminder"
      | "motivational_grow"
      | "last_reminder"
      | "expired_reactivate"
      | "premium_upgrade_offer";
    planId?: string | null;
    planName?: string | null;
    planDurationDays?: number | null;
    planFeatures?: string[] | null;
    originalPrice?: number | null;
    offerPrice?: number | null;
    discountPercent?: number | null;
    discountLabel?: string;
    daysRemainingOverride?: number | null;
    ctaLabel?: string;
    ctaUrl?: string;
    bannerTheme?: "gold" | "emerald" | "ocean" | "urgent";
    targetScope?: "all" | "expired_only" | "trial_only" | "no_items_only" | "selected_shops";
    targetShopIds?: string[];
    validFrom?: string;
    validUntil?: string;
    isActive?: boolean;
    isDismissible?: boolean;
    notifyNow?: boolean;
    alsoSendInboxMessage?: boolean;
    alsoSendEmail?: boolean;
  };

  const action = body.action || "create";
  const auth = await requireAdmin(
    request,
    "offers",
    action === "delete" ? "delete" : action === "create" ? "create" : "update"
  );
  if (!auth.ok) return auth.response;
  await ensurePartnerOpsSchema();
  const sql = getAdminSql();

  if (action === "create") {
    const id = `pofr_${crypto.randomUUID()}`;
    const title = String(body.title || "").trim();
    const message = String(body.message || "").trim();
    if (!title || !message) {
      return NextResponse.json({ error: "Offer title and message are required." }, { status: 400 });
    }
    const targetShopIds = Array.isArray(body.targetShopIds) ? body.targetShopIds : [];
    const targetScope = body.targetScope || "all";
    if (targetScope === "selected_shops" && targetShopIds.length === 0) {
      return NextResponse.json({ error: "Select at least one shop." }, { status: 400 });
    }

    let planName = body.planName?.trim() || null;
    let planDurationDays =
      body.planDurationDays !== undefined && body.planDurationDays !== null
        ? Math.max(1, Math.round(Number(body.planDurationDays)))
        : null;
    let planFeatures = Array.isArray(body.planFeatures)
      ? body.planFeatures.map((f) => String(f).trim()).filter(Boolean)
      : [];
    let originalPrice =
      body.originalPrice !== undefined && body.originalPrice !== null && String(body.originalPrice) !== ""
        ? Math.max(0, Number(body.originalPrice))
        : null;

    if (body.planId) {
      const pRows = await sql`SELECT * FROM admin_plans WHERE id = ${body.planId} LIMIT 1`;
      if (pRows[0]) {
        const pr = pRows[0];
        if (!planName) planName = String(pr.name);
        if (!planDurationDays) planDurationDays = Number(pr.duration_days || 30);
        if (planFeatures.length === 0 && Array.isArray(pr.features)) {
          planFeatures = (pr.features as unknown[]).map(String);
        }
        if (originalPrice === null) {
          originalPrice = Number(pr.original_price_inr || pr.price_inr || 0);
        }
      }
    }

    const offerPrice =
      body.offerPrice !== undefined && body.offerPrice !== null && String(body.offerPrice) !== ""
        ? Math.max(0, Number(body.offerPrice))
        : null;
    const discountPercent =
      body.discountPercent !== undefined && body.discountPercent !== null
        ? Math.max(0, Math.min(99, Number(body.discountPercent)))
        : originalPrice && offerPrice !== null && originalPrice > offerPrice
        ? Math.round(((originalPrice - offerPrice) / originalPrice) * 100)
        : null;
    const discountLabel =
      body.discountLabel?.trim() ||
      (discountPercent && discountPercent > 0
        ? `${discountPercent}% OFF${originalPrice && offerPrice !== null ? ` • Save ₹${Math.round(originalPrice - offerPrice)}` : ""}`
        : originalPrice && offerPrice !== null && originalPrice > offerPrice
        ? `Save ₹${Math.round(originalPrice - offerPrice)}`
        : null);

    const reminderType = body.reminderType || "offer";
    const ctaLabel = body.ctaLabel?.trim() || (reminderType.includes("reminder") ? "Pay & Continue Now" : "Claim Offer");
    const validFrom = body.validFrom || new Date().toISOString();
    const validUntil = body.validUntil || new Date(Date.now() + 7 * 86_400_000).toISOString();
    const daysRemainingOverride =
      body.daysRemainingOverride !== undefined && body.daysRemainingOverride !== null && String(body.daysRemainingOverride) !== ""
        ? Math.max(0, Math.round(Number(body.daysRemainingOverride)))
        : null;

    await sql`
      INSERT INTO partner_offers (
        id, title, message, badge_text, original_price, offer_price, discount_label,
        cta_label, cta_url, banner_theme, target_scope, target_shop_ids,
        valid_from, valid_until, is_active, is_dismissible,
        reminder_type, plan_id, plan_name, plan_duration_days, plan_features,
        discount_percent, days_remaining_override
      ) VALUES (
        ${id}, ${title}, ${message}, ${body.badgeText?.trim() || "SPECIAL OFFER"},
        ${originalPrice}, ${offerPrice}, ${discountLabel},
        ${ctaLabel}, ${body.ctaUrl?.trim() || "/partner"},
        ${body.bannerTheme || "gold"}, ${targetScope}, ${JSON.stringify(targetShopIds)}::jsonb,
        ${validFrom}::timestamptz, ${validUntil}::timestamptz,
        ${body.isActive !== false}, ${body.isDismissible !== false},
        ${reminderType}, ${body.planId || null}, ${planName}, ${planDurationDays},
        ${JSON.stringify(planFeatures)}::jsonb, ${discountPercent}, ${daysRemainingOverride}
      )
    `;

    const allShops = await sql`
      SELECT id, name, sub_status, current_period_end, is_lifetime_access
      FROM admin_ops_shops WHERE is_demo = FALSE
    `;
    const mp = await readMarketplace();
    const productCounts = new Map<string, number>();
    for (const p of mp.products || []) {
      productCounts.set(p.shopId, (productCounts.get(p.shopId) || 0) + 1);
    }
    const recipients = allShops.filter((s) => {
      const sid = String(s.id);
      if (targetScope === "all") return true;
      if (targetScope === "expired_only") return s.sub_status === "expired" || s.sub_status === "grace_period";
      if (targetScope === "trial_only") return s.sub_status === "trial" || s.sub_status === "expiring_soon";
      if (targetScope === "no_items_only") return (productCounts.get(sid) || 0) === 0;
      if (targetScope === "selected_shops") return targetShopIds.includes(sid);
      return false;
    });

    if (body.notifyNow !== false && recipients.length > 0) {
      const notifPrefix =
        reminderType === "last_reminder"
          ? "🚨 LAST REMINDER: "
          : reminderType === "premium_upgrade_offer"
          ? "👑 "
          : reminderType === "motivational_grow"
          ? "🚀 "
          : "🎁 ";
      await Promise.all(
        recipients.map((s) =>
          pushAppNotification({
            recipientRole: "shop_owner",
            shopId: String(s.id),
            title: `${notifPrefix}${title}`,
            body: message,
            type: reminderType.includes("reminder") || reminderType === "expired_reactivate" ? "subscription" : "offer",
            priority: "urgent",
            actionUrl: "/partner",
          })
        )
      );
    }

    if (body.alsoSendInboxMessage !== false && recipients.length > 0) {
      const msgId = `msg_${crypto.randomUUID()}`;
      const priceNote =
        offerPrice !== null
          ? `\n\nPlan: ${planName || "Subscription"}${planDurationDays ? ` (${planDurationDays} days)` : ""} — ₹${offerPrice}${discountLabel ? ` (${discountLabel})` : ""}`
          : "";
      await sql`
        INSERT INTO admin_messages (
          id, sender_id, sender_email, target_scope, target_shop_ids, title, body,
          category, priority, cta_url, sent_count
        ) VALUES (
          ${msgId}, ${auth.user.id}, ${auth.user.email},
          ${targetScope === "selected_shops" ? "selected_shops" : "all"},
          ${JSON.stringify(recipients.map((r) => String(r.id)))}::jsonb,
          ${title}, ${(message + priceNote).slice(0, 2000)},
          ${reminderType.includes("reminder") || reminderType === "expired_reactivate" ? "subscription" : "offer"},
          'urgent', '/partner', ${recipients.length}
        )
      `;
    }

    let emailSentCount = 0;
    let emailWarning: string | undefined;
    if (body.alsoSendEmail && recipients.length > 0) {
      for (const s of recipients) {
        const sid = String(s.id);
        const ownerAcct = mp.owners.find((o) => o.shopId === sid);
        if (!ownerAcct?.email) continue;
        const computedDays =
          daysRemainingOverride !== null
            ? daysRemainingOverride
            : s.is_lifetime_access
            ? null
            : s.current_period_end
            ? Math.ceil((new Date(String(s.current_period_end)).getTime() - Date.now()) / 86_400_000)
            : null;
        const res = await sendPartnerReminderEmail({
          to: ownerAcct.email,
          shopName: String(s.name || ownerAcct.name),
          title,
          badgeText: body.badgeText?.trim() || "SUBSCRIPTION ALERT",
          message,
          planName,
          originalPrice,
          offerPrice,
          discountLabel,
          daysLeft: computedDays,
          ctaLabel,
        });
        if (res.ok) emailSentCount += 1;
        if (res.domainBlocked) {
          emailWarning =
            "Resend blocked some emails because your sender domain is not verified yet. In-app banner, popup alert, and inbox message were delivered!";
          break;
        }
      }
    }

    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "partner_offer_create",
      resource: "offers",
      entityId: id,
      newValue: {
        title,
        reminderType,
        targetScope,
        recipientCount: recipients.length,
        planName,
        offerPrice,
        discountPercent,
        emailSentCount,
        validUntil,
      },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({
      ok: true,
      id,
      recipientCount: recipients.length,
      emailSentCount,
      emailWarning,
    });
  }

  if (action === "toggle" && body.id) {
    await sql`UPDATE partner_offers SET is_active = ${Boolean(body.isActive)} WHERE id = ${body.id}`;
    return NextResponse.json({ ok: true });
  }

  if (action === "delete" && body.id) {
    await sql`DELETE FROM partner_offers WHERE id = ${body.id}`;
    return NextResponse.json({ ok: true });
  }

  if (action === "update" && body.id) {
    await sql`
      UPDATE partner_offers
      SET title = COALESCE(${body.title?.trim() || null}, title),
          message = COALESCE(${body.message?.trim() || null}, message),
          badge_text = COALESCE(${body.badgeText?.trim() || null}, badge_text),
          original_price = ${body.originalPrice ?? null},
          offer_price = ${body.offerPrice ?? null},
          discount_label = ${body.discountLabel?.trim() || null},
          cta_label = COALESCE(${body.ctaLabel?.trim() || null}, cta_label),
          banner_theme = COALESCE(${body.bannerTheme || null}, banner_theme),
          target_scope = COALESCE(${body.targetScope || null}, target_scope),
          target_shop_ids = ${body.targetShopIds ? JSON.stringify(body.targetShopIds) : JSON.stringify([])}::jsonb,
          valid_until = COALESCE(${body.validUntil || null}::timestamptz, valid_until),
          is_dismissible = COALESCE(${body.isDismissible ?? null}, is_dismissible),
          is_active = COALESCE(${body.isActive ?? null}, is_active)
      WHERE id = ${body.id}
    `;
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Invalid partner offer action." }, { status: 400 });
}
