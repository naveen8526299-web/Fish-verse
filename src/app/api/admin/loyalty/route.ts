import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { getAdminSql } from "@/lib/admin-db";
import {
  computeLoyaltyProfitability,
  ensureCustomerLoyaltyAccount,
  ensureLoyaltySchema,
  getLoyaltyRules,
  getMembershipTiers,
  getSellerTiers,
  writeLoyaltyAudit,
} from "@/lib/loyalty-db";
import { readMarketplace } from "@/lib/marketplace";
import { extractIndian10Digits } from "@/lib/marketplace-types";

export async function GET(request: Request) {
  const auth = await requireAdmin(request, "settings", "view");
  if (!auth.ok) return auth.response;

  await ensureLoyaltySchema();
  const sql = getAdminSql();
  const state = await readMarketplace();

  const [rules, tiers, sellerTiers, profitability, campaigns, transactions, referrals, accounts, audits] =
    await Promise.all([
      getLoyaltyRules(),
      getMembershipTiers(),
      getSellerTiers(),
      computeLoyaltyProfitability(state.orders),
      sql`SELECT * FROM reward_campaigns ORDER BY created_at DESC LIMIT 50`,
      sql`SELECT * FROM loyalty_transactions ORDER BY created_at DESC LIMIT 80`,
      sql`SELECT * FROM referrals ORDER BY created_at DESC LIMIT 50`,
      sql`SELECT * FROM loyalty_accounts ORDER BY updated_at DESC LIMIT 50`,
      sql`SELECT * FROM loyalty_audit_logs ORDER BY created_at DESC LIMIT 60`,
    ]);

  return NextResponse.json({
    rules,
    tiers,
    sellerTiers,
    profitability,
    campaigns,
    transactions,
    referrals,
    accounts,
    audits,
  });
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request, "settings", "update");
  if (!auth.ok) return auth.response;

  try {
    await ensureLoyaltySchema();
    const sql = getAdminSql();
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || "");
    const reason = String(body.reason || "").trim();

    if (reason.length < 3) {
      return NextResponse.json(
        { error: "Mandatory audit reason (min 3 characters) is required." },
        { status: 400 }
      );
    }

    if (action === "update_rules") {
      const oldRules = await getLoyaltyRules();
      await sql`
        UPDATE loyalty_rules SET
          enabled = ${Boolean(body.enabled)},
          points_per_100_inr = ${Math.max(0, Number(body.pointsPer100Inr ?? oldRules.pointsPer100Inr))},
          point_value_inr = ${Math.max(0.1, Number(body.pointValueInr ?? oldRules.pointValueInr))},
          min_order_for_earn = ${Math.max(0, Number(body.minOrderForEarn ?? oldRules.minOrderForEarn))},
          min_points_to_redeem = ${Math.max(0, Math.round(Number(body.minPointsToRedeem ?? oldRules.minPointsToRedeem)))},
          max_redemption_pct_of_order = ${Math.max(0, Math.min(100, Number(body.maxRedemptionPctOfOrder ?? oldRules.maxRedemptionPctOfOrder)))},
          max_redemption_points_per_order = ${Math.max(0, Math.round(Number(body.maxRedemptionPointsPerOrder ?? oldRules.maxRedemptionPointsPerOrder)))},
          point_expiry_days = ${Math.max(30, Math.round(Number(body.pointExpiryDays ?? oldRules.pointExpiryDays)))},
          first_order_bonus_points = ${Math.max(0, Math.round(Number(body.firstOrderBonusPoints ?? oldRules.firstOrderBonusPoints)))},
          referral_referrer_points = ${Math.max(0, Math.round(Number(body.referralReferrerPoints ?? oldRules.referralReferrerPoints)))},
          referral_referred_points = ${Math.max(0, Math.round(Number(body.referralReferredPoints ?? oldRules.referralReferredPoints)))},
          referral_min_order_inr = ${Math.max(0, Number(body.referralMinOrderInr ?? oldRules.referralMinOrderInr))},
          max_referrals_per_account = ${Math.max(1, Math.round(Number(body.maxReferralsPerAccount ?? oldRules.maxReferralsPerAccount)))},
          allow_coupon_stacking = ${Boolean(body.allowCouponStacking)},
          birthday_bonus_points = ${Math.max(0, Math.round(Number(body.birthdayBonusPoints ?? oldRules.birthdayBonusPoints)))},
          updated_at = NOW(),
          updated_by = ${auth.user.id}
        WHERE id = 'default'
      `;
      const newRules = await getLoyaltyRules();
      await writeLoyaltyAudit({
        actorUserId: auth.user.id,
        actorRole: auth.user.role,
        action: "update_rules",
        resource: "loyalty_rules",
        entityId: "default",
        oldValue: oldRules,
        newValue: newRules,
        reason,
      });
      return NextResponse.json({ ok: true, rules: newRules });
    }

    if (action === "adjust_points") {
      const phone10 = extractIndian10Digits(String(body.customerPhone || ""));
      const delta = Math.round(Number(body.pointsDelta || 0));
      if (!phone10 || delta === 0) {
        return NextResponse.json({ error: "Valid 10-digit phone and non-zero points required." }, { status: 400 });
      }
      const acct = await ensureCustomerLoyaltyAccount(phone10);
      if (delta < 0 && acct.pointsBalance + delta < 0) {
        return NextResponse.json({ error: "Cannot adjust balance below zero." }, { status: 400 });
      }
      await sql`
        UPDATE loyalty_accounts
        SET points_balance = GREATEST(0, points_balance + ${delta}),
            lifetime_points_earned = lifetime_points_earned + ${delta > 0 ? delta : 0},
            updated_at = NOW()
        WHERE customer_phone = ${phone10}
      `;
      await sql`
        INSERT INTO loyalty_transactions (id, customer_phone, tx_type, points, status, reason, note, actor_user_id)
        VALUES (${`lt_${crypto.randomUUID()}`}, ${phone10}, 'admin_adjust', ${delta}, 'posted', ${reason}, ${`Admin adjust (${delta > 0 ? "+" : ""}${delta}): ${reason}`}, ${auth.user.id})
      `;
      await writeLoyaltyAudit({
        actorUserId: auth.user.id,
        actorRole: auth.user.role,
        action: "adjust_points",
        resource: "loyalty_accounts",
        entityId: phone10,
        oldValue: { pointsBalance: acct.pointsBalance },
        newValue: { pointsBalance: acct.pointsBalance + delta, delta },
        reason,
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "suspend_account") {
      const phone10 = extractIndian10Digits(String(body.customerPhone || ""));
      const suspended = Boolean(body.suspended);
      if (!phone10) return NextResponse.json({ error: "Valid phone required." }, { status: 400 });
      await ensureCustomerLoyaltyAccount(phone10);
      await sql`
        UPDATE loyalty_accounts
        SET is_suspended = ${suspended},
            suspended_reason = ${suspended ? reason : null},
            updated_at = NOW()
        WHERE customer_phone = ${phone10}
      `;
      await writeLoyaltyAudit({
        actorUserId: auth.user.id,
        actorRole: auth.user.role,
        action: suspended ? "suspend_account" : "unsuspend_account",
        resource: "loyalty_accounts",
        entityId: phone10,
        newValue: { suspended },
        reason,
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "update_tier") {
      const slug = String(body.slug || "").trim();
      await sql`
        UPDATE membership_tiers
        SET min_spend_12m = ${Math.max(0, Number(body.minSpend12m || 0))},
            min_orders_12m = ${Math.max(0, Math.round(Number(body.minOrders12m || 0)))},
            earn_multiplier = ${Math.max(1, Number(body.earnMultiplier || 1))}
        WHERE slug = ${slug}
      `;
      await writeLoyaltyAudit({
        actorUserId: auth.user.id,
        actorRole: auth.user.role,
        action: "update_tier",
        resource: "membership_tiers",
        entityId: slug,
        newValue: body,
        reason,
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "update_seller_tier") {
      const slug = String(body.slug || "").trim();
      await sql`
        UPDATE seller_achievements
        SET min_completed_orders = ${Math.max(0, Math.round(Number(body.minCompletedOrders || 0)))},
            min_avg_rating = ${Math.max(0, Math.min(5, Number(body.minAvgRating || 0)))}
        WHERE slug = ${slug}
      `;
      await writeLoyaltyAudit({
        actorUserId: auth.user.id,
        actorRole: auth.user.role,
        action: "update_seller_tier",
        resource: "seller_achievements",
        entityId: slug,
        newValue: body,
        reason,
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "create_campaign") {
      const title = String(body.title || "").trim().slice(0, 120);
      if (!title) return NextResponse.json({ error: "Campaign title required." }, { status: 400 });
      const id = `cmp_${crypto.randomUUID()}`;
      await sql`
        INSERT INTO reward_campaigns (
          id, title, title_ta, description, campaign_type, bonus_points, multiplier,
          min_order_value, budget_inr, per_user_limit, starts_at, ends_at, is_active
        ) VALUES (
          ${id},
          ${title},
          ${body.titleTa ? String(body.titleTa).slice(0, 120) : null},
          ${body.description ? String(body.description).slice(0, 300) : null},
          ${String(body.campaignType || "festival")},
          ${Math.max(0, Math.round(Number(body.bonusPoints || 0)))},
          ${Math.max(1, Number(body.multiplier || 1))},
          ${Math.max(0, Number(body.minOrderValue || 0))},
          ${Math.max(0, Number(body.budgetInr || 0))},
          ${Math.max(1, Math.round(Number(body.perUserLimit || 1)))},
          ${body.startsAt ? String(body.startsAt) : new Date().toISOString()},
          ${body.endsAt ? String(body.endsAt) : new Date(Date.now() + 30 * 86400_000).toISOString()},
          TRUE
        )
      `;
      await writeLoyaltyAudit({
        actorUserId: auth.user.id,
        actorRole: auth.user.role,
        action: "create_campaign",
        resource: "reward_campaigns",
        entityId: id,
        newValue: { title, bonusPoints: body.bonusPoints, budgetInr: body.budgetInr },
        reason,
      });
      return NextResponse.json({ ok: true, id });
    }

    if (action === "toggle_campaign") {
      const id = String(body.id || "").trim();
      const isActive = Boolean(body.isActive);
      await sql`UPDATE reward_campaigns SET is_active = ${isActive} WHERE id = ${id}`;
      await writeLoyaltyAudit({
        actorUserId: auth.user.id,
        actorRole: auth.user.role,
        action: "toggle_campaign",
        resource: "reward_campaigns",
        entityId: id,
        newValue: { isActive },
        reason,
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unsupported admin loyalty action." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Admin loyalty update failed." }, { status: 500 });
  }
}
