import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  computeDaysRemaining,
  deriveSubStatus,
  ensurePartnerOpsSchema,
  pushAppNotification,
} from "@/lib/partner-ops-db";
import { getAdminSql } from "@/lib/admin-db";
import { requireAdmin, writeAuditLog } from "@/lib/admin-auth";
import { syncMarketplaceIntoAdminOps } from "@/lib/admin-sync";
import { mutateMarketplace, readMarketplace } from "@/lib/marketplace";
import { reverseOrderRewardsIdempotent } from "@/lib/loyalty-db";
import { getRazorpayServerSecrets, makePaymentEvent, razorpayApiRequest } from "@/lib/razorpay-server";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "finance", "view");
  if (!auth.ok) return auth.response;
  await ensurePartnerOpsSchema();
  await syncMarketplaceIntoAdminOps().catch(() => {});
  const sql = getAdminSql();

  const url = new URL(request.url);
  const includeDemo = url.searchParams.get("includeDemo") === "true";

  const [plans, subscriptions, shops, webhooks, refunds, payouts] = await Promise.all([
    sql`SELECT * FROM admin_plans ORDER BY price_inr ASC`,
    sql`SELECT * FROM admin_subscriptions WHERE (${includeDemo} OR is_demo = FALSE) ORDER BY updated_at DESC, created_at DESC`,
    sql`SELECT id, name, area, city, status, subscription_status, is_demo FROM admin_ops_shops WHERE (${includeDemo} OR is_demo = FALSE) ORDER BY is_demo ASC, name ASC`,
    sql`SELECT * FROM payment_webhook_events ORDER BY created_at DESC LIMIT 100`,
    sql`SELECT * FROM admin_refund_requests WHERE (${includeDemo} OR is_demo = FALSE) ORDER BY created_at DESC`,
    sql`SELECT * FROM admin_payouts WHERE (${includeDemo} OR is_demo = FALSE) ORDER BY created_at DESC`,
  ]);

  const activeSubs = subscriptions.filter((s) => s.status === "active" && !s.is_demo);
  const trialingSubs = subscriptions.filter((s) => s.status === "trialing" && !s.is_demo);
  const mrrInr = activeSubs.reduce((sum, s) => {
    const cycle = String(s.billing_cycle || "monthly");
    const amt = Number(s.amount_inr || 0);
    if (cycle === "yearly") return sum + amt / 12;
    if (cycle === "quarterly") return sum + amt / 3;
    return sum + amt;
  }, 0);

  return NextResponse.json({
    plans,
    subscriptions,
    shops,
    webhooks,
    refunds,
    payouts,
    summary: {
      activePlans: plans.filter((p) => p.active).length,
      activeSubscriptions: activeSubs.length,
      trialingSubscriptions: trialingSubs.length,
      mrrInr: Math.round(mrrInr),
      pendingRefunds: refunds.filter((r) => r.status === "pending").length,
      pendingPayoutsInr: Math.round(
        payouts
          .filter((p) => p.status !== "paid" && !p.is_demo)
          .reduce((sum, p) => sum + Number(p.net_payout_inr || 0), 0)
      ),
    },
  });
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "finance", "update");
  if (!auth.ok) return auth.response;
  await ensurePartnerOpsSchema();
  const sql = getAdminSql();

  const body = (await request.json()) as {
    action?:
      | "create_plan"
      | "update_plan"
      | "assign_subscription"
      | "update_subscription"
      | "generate_payouts"
      | "refund_decision"
      | "payout_status";
    planId?: string;
    name?: string;
    priceInr?: number;
    originalPriceInr?: number | null;
    discountPercent?: number;
    isPremium?: boolean;
    billingCycle?: "monthly" | "quarterly" | "yearly";
    trialDays?: number;
    commissionPct?: number;
    maxProducts?: number;
    badgeLabel?: string;
    features?: string[];
    active?: boolean;
    shopId?: string;
    subscriptionId?: string;
    status?: "active" | "trialing" | "past_due" | "cancelled" | "scheduled" | "approved" | "paid" | "hold";
    durationDays?: number;
    renewalDate?: string;
    customAmountInr?: number;
    paymentRef?: string;
    notes?: string;
    periodLabel?: string;
    refundId?: string;
    decision?: "approved" | "rejected" | "processed";
    decisionNote?: string;
    payoutId?: string;
    utrRef?: string;
  };

  if (body.action === "create_plan") {
    const name = String(body.name || "").trim();
    if (name.length < 2) {
      return NextResponse.json({ error: "Plan name is required." }, { status: 400 });
    }
    const id = `plan_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_${Date.now().toString(36)}`;
    const priceInr = Math.max(0, Number(body.priceInr || 0));
    const originalPriceInr =
      body.originalPriceInr !== undefined && body.originalPriceInr !== null && String(body.originalPriceInr) !== ""
        ? Math.max(0, Number(body.originalPriceInr))
        : null;
    const discountPercent =
      body.discountPercent !== undefined
        ? Math.min(99, Math.max(0, Number(body.discountPercent)))
        : originalPriceInr && originalPriceInr > priceInr
        ? Math.round(((originalPriceInr - priceInr) / originalPriceInr) * 100)
        : 0;
    const billingCycle =
      body.billingCycle === "yearly" || body.billingCycle === "quarterly"
        ? body.billingCycle
        : "monthly";
    const defaultDurationDays = billingCycle === "yearly" ? 365 : billingCycle === "quarterly" ? 90 : 30;
    const durationDays = Math.max(1, Math.round(Number(body.durationDays || defaultDurationDays)));
    const isPremium = Boolean(body.isPremium);
    const trialDays = Math.max(0, Math.round(Number(body.trialDays || 0)));
    const commissionPct = Math.min(50, Math.max(0, Number(body.commissionPct ?? 8)));
    const maxProducts = Math.max(1, Math.round(Number(body.maxProducts || 50)));
    const features = Array.isArray(body.features)
      ? body.features.map((f) => String(f).trim()).filter(Boolean)
      : [];

    await sql`
      INSERT INTO admin_plans (
        id, name, price_inr, original_price_inr, discount_percent, duration_days, is_premium,
        billing_cycle, trial_days, commission_pct,
        max_products, badge_label, features, active, updated_at
      ) VALUES (
        ${id}, ${name}, ${priceInr}, ${originalPriceInr}, ${discountPercent}, ${durationDays}, ${isPremium},
        ${billingCycle}, ${trialDays}, ${commissionPct},
        ${maxProducts}, ${body.badgeLabel?.trim() || null}, ${JSON.stringify(features)}::jsonb,
        ${body.active !== false}, NOW()
      )
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "plan_create",
      resource: "finance",
      entityId: id,
      newValue: { name, priceInr, billingCycle, commissionPct, maxProducts, trialDays },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true, id });
  }

  if (body.action === "update_plan" && body.planId) {
    const prevRows = await sql`SELECT * FROM admin_plans WHERE id = ${body.planId} LIMIT 1`;
    if (prevRows.length === 0) {
      return NextResponse.json({ error: "Plan not found." }, { status: 404 });
    }
    const prev = prevRows[0];
    const nextFeatures = Array.isArray(body.features)
      ? body.features.map((f) => String(f).trim()).filter(Boolean)
      : null;

    await sql`
      UPDATE admin_plans
      SET name = COALESCE(${body.name?.trim() || null}, name),
          price_inr = ${body.priceInr !== undefined ? Math.max(0, Number(body.priceInr)) : Number(prev.price_inr)},
          original_price_inr = ${body.originalPriceInr !== undefined ? (body.originalPriceInr === null ? null : Math.max(0, Number(body.originalPriceInr))) : prev.original_price_inr},
          discount_percent = ${body.discountPercent !== undefined ? Math.min(99, Math.max(0, Number(body.discountPercent))) : Number(prev.discount_percent ?? 0)},
          duration_days = ${body.durationDays !== undefined ? Math.max(1, Math.round(Number(body.durationDays))) : Number(prev.duration_days ?? 30)},
          is_premium = ${body.isPremium !== undefined ? Boolean(body.isPremium) : Boolean(prev.is_premium)},
          billing_cycle = COALESCE(${body.billingCycle || null}, billing_cycle),
          trial_days = ${body.trialDays !== undefined ? Math.max(0, Math.round(Number(body.trialDays))) : Number(prev.trial_days)},
          commission_pct = ${body.commissionPct !== undefined ? Math.min(50, Math.max(0, Number(body.commissionPct))) : Number(prev.commission_pct ?? 8)},
          max_products = ${body.maxProducts !== undefined ? Math.max(1, Math.round(Number(body.maxProducts))) : Number(prev.max_products ?? 50)},
          badge_label = ${body.badgeLabel !== undefined ? (body.badgeLabel.trim() || null) : prev.badge_label},
          features = ${nextFeatures ? JSON.stringify(nextFeatures) : JSON.stringify(prev.features || [])}::jsonb,
          active = ${body.active !== undefined ? Boolean(body.active) : Boolean(prev.active)},
          updated_at = NOW()
      WHERE id = ${body.planId}
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "plan_update",
      resource: "finance",
      entityId: body.planId,
      oldValue: {
        price_inr: prev.price_inr,
        commission_pct: prev.commission_pct,
        active: prev.active,
      },
      newValue: body,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "assign_subscription" && body.shopId && body.planId) {
    const [shopRows, planRows] = await Promise.all([
      sql`SELECT id, name, is_demo FROM admin_ops_shops WHERE id = ${body.shopId} LIMIT 1`,
      sql`SELECT * FROM admin_plans WHERE id = ${body.planId} LIMIT 1`,
    ]);
    if (shopRows.length === 0 || planRows.length === 0) {
      return NextResponse.json({ error: "Selected shop or plan not found." }, { status: 404 });
    }
    const shop = shopRows[0];
    const plan = planRows[0];
    const subStatus =
      body.status === "trialing" || body.status === "past_due" || body.status === "cancelled"
        ? body.status
        : "active";
    const defaultDays =
      subStatus === "trialing"
        ? Number(plan.trial_days || 14)
        : plan.billing_cycle === "yearly"
        ? 365
        : plan.billing_cycle === "quarterly"
        ? 90
        : 30;
    const durationDays = Math.max(1, Math.round(Number(body.durationDays || defaultDays)));
    const parsedExplicitDate = body.renewalDate
      ? new Date(body.renewalDate.length === 10 ? `${body.renewalDate}T23:59:59+05:30` : body.renewalDate)
      : null;
    const renewalDate =
      parsedExplicitDate && Number.isFinite(parsedExplicitDate.getTime())
        ? parsedExplicitDate.toISOString()
        : new Date(Date.now() + durationDays * 86_400_000).toISOString();
    const amountInr =
      body.customAmountInr !== undefined
        ? Math.max(0, Number(body.customAmountInr))
        : Number(plan.price_inr || 0);

    // Replace/update existing subscription for this shop cleanly
    const existing = await sql`SELECT id FROM admin_subscriptions WHERE shop_id = ${shop.id} LIMIT 1`;
    const subId = existing[0]?.id ? String(existing[0].id) : `sub_${crypto.randomUUID()}`;

    await sql`
      INSERT INTO admin_subscriptions (
        id, shop_id, shop_name, plan_id, plan_name, status, amount_inr,
        renewal_date, payment_ref, notes, billing_cycle, is_demo, created_at, updated_at
      ) VALUES (
        ${subId}, ${String(shop.id)}, ${String(shop.name)}, ${String(plan.id)}, ${String(plan.name)},
        ${subStatus}, ${amountInr}, ${renewalDate}::timestamptz,
        ${body.paymentRef?.trim() || null}, ${body.notes?.trim() || null},
        ${String(plan.billing_cycle || "monthly")}, ${Boolean(shop.is_demo)}, NOW(), NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        plan_id = EXCLUDED.plan_id,
        plan_name = EXCLUDED.plan_name,
        status = EXCLUDED.status,
        amount_inr = EXCLUDED.amount_inr,
        renewal_date = EXCLUDED.renewal_date,
        payment_ref = COALESCE(EXCLUDED.payment_ref, admin_subscriptions.payment_ref),
        notes = COALESCE(EXCLUDED.notes, admin_subscriptions.notes),
        billing_cycle = EXCLUDED.billing_cycle,
        updated_at = NOW()
    `;

    const mappedOpsStatus =
      subStatus === "trialing"
        ? "trial"
        : subStatus === "past_due"
        ? "grace_period"
        : subStatus === "cancelled"
        ? "cancelled"
        : "active";
    await sql`
      UPDATE admin_ops_shops
      SET subscription_status = ${subStatus},
          plan_type = ${String(plan.name)},
          sub_status = ${mappedOpsStatus},
          current_period_start = NOW(),
          current_period_end = ${renewalDate}::timestamptz,
          next_payment_amount = ${amountInr},
          is_lifetime_access = FALSE,
          updated_at = NOW()
      WHERE id = ${String(shop.id)}
    `;
    await pushAppNotification({
      recipientRole: "shop_owner",
      shopId: String(shop.id),
      title: `Plan Updated: ${String(plan.name)}`,
      body: `Your shop subscription is now ${subStatus.toUpperCase()} for ${durationDays} days (₹${amountInr}).`,
      type: "subscription",
      priority: "urgent",
      actionUrl: "/partner",
    }).catch(() => {});

    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "subscription_assign_activate",
      resource: "finance",
      entityId: subId,
      newValue: {
        shop: shop.name,
        plan: plan.name,
        status: subStatus,
        amountInr,
        renewalDate,
        paymentRef: body.paymentRef || null,
      },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true, id: subId });
  }

  if (body.action === "update_subscription" && body.subscriptionId) {
    const prevRows = await sql`SELECT * FROM admin_subscriptions WHERE id = ${body.subscriptionId} LIMIT 1`;
    if (prevRows.length === 0) {
      return NextResponse.json({ error: "Subscription not found." }, { status: 404 });
    }
    const prev = prevRows[0];
    const nextStatus =
      body.status === "active" ||
      body.status === "trialing" ||
      body.status === "past_due" ||
      body.status === "cancelled"
        ? body.status
        : String(prev.status);
    const extendDays = Number(body.durationDays || 0);
    const baseTime =
      prev.renewal_date && new Date(String(prev.renewal_date)).getTime() > Date.now()
        ? new Date(String(prev.renewal_date)).getTime()
        : Date.now();
    const nextRenewal = body.renewalDate
      ? new Date(body.renewalDate.length === 10 ? `${body.renewalDate}T23:59:59+05:30` : body.renewalDate).toISOString()
      : extendDays > 0
      ? new Date(baseTime + extendDays * 86_400_000).toISOString()
      : prev.renewal_date
      ? String(prev.renewal_date)
      : new Date(Date.now() + 30 * 86_400_000).toISOString();

    await sql`
      UPDATE admin_subscriptions
      SET status = ${nextStatus},
          renewal_date = ${nextRenewal}::timestamptz,
          payment_ref = COALESCE(${body.paymentRef?.trim() || null}, payment_ref),
          notes = COALESCE(${body.notes?.trim() || null}, notes),
          updated_at = NOW()
      WHERE id = ${body.subscriptionId}
    `;

    const mappedOpsStatus =
      nextStatus === "trialing"
        ? "trial"
        : nextStatus === "past_due"
        ? "grace_period"
        : nextStatus === "cancelled"
        ? "cancelled"
        : "active";
    await sql`
      UPDATE admin_ops_shops
      SET subscription_status = ${nextStatus},
          sub_status = ${mappedOpsStatus},
          current_period_end = ${nextRenewal}::timestamptz,
          updated_at = NOW()
      WHERE id = ${String(prev.shop_id)}
    `;

    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: `subscription_${nextStatus}`,
      resource: "finance",
      entityId: body.subscriptionId,
      oldValue: { status: prev.status, renewal_date: prev.renewal_date },
      newValue: { status: nextStatus, renewal_date: nextRenewal, extendDays },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "generate_payouts") {
    await syncMarketplaceIntoAdminOps().catch(() => {});
    const periodLabel =
      String(body.periodLabel || "").trim() ||
      `Settlement ${new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`;

    const rows = await sql`
      SELECT
        o.shop_id,
        o.shop_name,
        COALESCE(SUM(GREATEST(0, o.grand_total - o.delivery_fee)), 0)::float AS gross_gmv,
        COALESCE(p.commission_pct, 8)::float AS commission_pct,
        BOOL_OR(o.is_demo) AS is_demo
      FROM admin_ops_orders o
      LEFT JOIN admin_subscriptions s ON s.shop_id = o.shop_id AND s.status IN ('active','trialing')
      LEFT JOIN admin_plans p ON p.id = s.plan_id
      WHERE o.order_status = 'delivered' AND o.payment_status = 'paid' AND o.is_demo = FALSE
      GROUP BY o.shop_id, o.shop_name, p.commission_pct
      HAVING SUM(GREATEST(0, o.grand_total - o.delivery_fee)) > 0
    `;

    let created = 0;
    let skippedDuplicates = 0;
    for (const r of rows) {
      const dup = await sql`
        SELECT id FROM admin_payouts
        WHERE shop_id = ${String(r.shop_id)} AND period_label = ${periodLabel}
        LIMIT 1
      `;
      if (dup.length > 0) {
        skippedDuplicates += 1;
        continue;
      }
      const refAgg = await sql`
        SELECT COALESCE(SUM(amount_inr), 0)::float AS refunded
        FROM admin_refund_requests
        WHERE (shop_id = ${String(r.shop_id)} OR (shop_id IS NULL AND shop_name = ${String(r.shop_name)}))
          AND status = 'processed'
          AND is_demo = FALSE
      `;
      const refunded = Math.round(Number(refAgg[0]?.refunded || 0));
      const gross = Math.round(Number(r.gross_gmv || 0));
      const commPct = Number(r.commission_pct ?? 8);
      const commission = Math.round((gross * commPct) / 100);
      const net = Math.max(0, gross - commission - refunded);
      const id = `pay_${crypto.randomUUID()}`;
      await sql`
        INSERT INTO admin_payouts (
          id, shop_id, shop_name, period_label, gross_gmv, commission_inr,
          net_payout_inr, status, is_demo
        ) VALUES (
          ${id}, ${String(r.shop_id)}, ${String(r.shop_name)}, ${periodLabel},
          ${gross}, ${commission}, ${net}, 'scheduled', FALSE
        )
      `;
      created += 1;
    }

    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "payout_batch_generate",
      resource: "finance",
      entityId: periodLabel,
      newValue: { periodLabel, created, skippedDuplicates },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true, created, skippedDuplicates });
  }

  if (body.action === "refund_decision" && body.refundId && body.decision) {
    const refRows = await sql`SELECT * FROM admin_refund_requests WHERE id = ${body.refundId} LIMIT 1`;
    if (refRows.length === 0) {
      return NextResponse.json({ error: "Refund request not found." }, { status: 404 });
    }
    const refRow = refRows[0];
    const currentStatus = String(refRow.status || "");

    const allowedNext: Record<string, string[]> = {
      pending: ["approved", "rejected"],
      approved: ["processed", "rejected"],
      rejected: [],
      processed: [],
    };
    if (!allowedNext[currentStatus]?.includes(body.decision)) {
      return NextResponse.json(
        { error: `Invalid refund transition: ${currentStatus} -> ${body.decision}.` },
        { status: 409 }
      );
    }

    let gatewayRef = String(body.paymentRef || "").trim();
    if (body.decision === "processed") {
      const mp = await readMarketplace();
      const order = mp.orders.find((o) => o.id === String(refRow.order_id));

      // For Razorpay-paid orders, execute real gateway refund (never fake processed!)
      if (order?.razorpayPaymentId) {
        const { keyId, keySecret } = getRazorpayServerSecrets();
        if (!keyId || !keySecret) {
          return NextResponse.json(
            {
              error:
                "Razorpay server keys are not configured. Cannot issue automated gateway refund for a Razorpay order.",
            },
            { status: 503 }
          );
        }
        const refundPaise = Math.round(Number(refRow.amount_inr || 0) * 100);
        const rzpRef = await razorpayApiRequest<{ id?: string; status?: string; error?: { description?: string } }>(
          `/payments/${encodeURIComponent(order.razorpayPaymentId)}/refund`,
          {
            method: "POST",
            keyId,
            keySecret,
            body: {
              amount: refundPaise,
              notes: { refund_request_id: body.refundId, order_id: order.id },
            },
          }
        );
        if (!rzpRef.ok || !rzpRef.data?.id) {
          return NextResponse.json(
            { error: rzpRef.data?.error?.description || "Razorpay refund API failed." },
            { status: 502 }
          );
        }
        gatewayRef = rzpRef.data.id;
      } else if (!gatewayRef) {
        return NextResponse.json(
          { error: "Provide a bank/UPI refund UTR reference (paymentRef) before marking processed." },
          { status: 400 }
        );
      }

      if (order) {
        const isFull = Number(refRow.amount_inr || 0) >= Number(order.grandTotal || 0);
        const nextPayStatus = order.razorpayPaymentId
          ? ("REFUND_PENDING" as const)
          : isFull
          ? ("REFUNDED" as const)
          : ("PARTIALLY_REFUNDED" as const);
        const ev = makePaymentEvent({
          orderId: order.id,
          shopId: order.shopId,
          invoiceNumber: order.invoiceNumber,
          eventType: "admin_refund_initiated",
          paymentMethod: order.paymentMethod,
          status: nextPayStatus,
          expectedAmountPaise: Math.round(Number(order.grandTotal) * 100),
          receivedAmountPaise: Math.round(Number(refRow.amount_inr || 0) * 100),
          mismatchFlag: false,
          providerRef: gatewayRef,
          actor: auth.user.email,
          notes: body.decisionNote || `Refund ${gatewayRef}`,
        });
        await mutateMarketplace((latest) => ({
          ...latest,
          orders: latest.orders.map((o) =>
            o.id !== order.id
              ? o
              : {
                  ...o,
                  paymentStatus: nextPayStatus,
                  ...(isFull && !order.razorpayPaymentId ? { paymentStage: "fully_refunded" as const } : {}),
                }
          ),
          paymentEvents: [ev, ...latest.paymentEvents],
        }));
        if (!order.razorpayPaymentId) {
          const ratio = order.grandTotal > 0 ? Math.min(1, Number(refRow.amount_inr) / order.grandTotal) : 1;
          await reverseOrderRewardsIdempotent({
            orderId: order.id,
            customerPhone: order.customerPhone,
            reason: `Admin UPI refund processed (${gatewayRef})`,
            refundRatio: ratio,
            actorUserId: auth.user.id,
          }).catch(() => {});
        }
      }
    }

    await sql`
      UPDATE admin_refund_requests
      SET status = ${body.decision}, decided_by = ${auth.user.email},
          decision_note = ${[body.decisionNote, gatewayRef ? `Ref: ${gatewayRef}` : ""].filter(Boolean).join(" | ") || null},
          updated_at = NOW()
      WHERE id = ${body.refundId} AND status = ${currentStatus}
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: `refund_${body.decision}`,
      resource: "finance",
      entityId: body.refundId,
      oldValue: { status: currentStatus },
      newValue: { status: body.decision, gatewayRef: gatewayRef || null },
      reason: body.decisionNote || null,
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true, gatewayRef: gatewayRef || null });
  }

  if (body.action === "payout_status" && body.payoutId && body.status) {
    await sql`
      UPDATE admin_payouts
      SET status = ${body.status}, utr_ref = COALESCE(${body.utrRef ?? null}, utr_ref)
      WHERE id = ${body.payoutId}
    `;
    await writeAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: `payout_${body.status}`,
      resource: "finance",
      entityId: body.payoutId,
      newValue: { status: body.status, utrRef: body.utrRef },
      ipAddress: auth.ip,
      userAgent: auth.userAgent,
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported finance action." }, { status: 400 });
}
