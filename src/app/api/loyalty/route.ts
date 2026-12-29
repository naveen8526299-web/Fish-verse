import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  claimReferralIdempotent,
  ensureCustomerLoyaltyAccount,
  ensureLoyaltySchema,
  getActiveCampaigns,
  getLoyaltyRules,
  getMembershipTiers,
  hashSignal,
  resolveMembershipTier,
  validatePointsRedemption,
} from "@/lib/loyalty-db";
import { getAdminSql } from "@/lib/admin-db";
import { isNeonConfigured } from "@/lib/neon-db";
import { getCustomerSession } from "@/lib/customer-session";
import { readMarketplace } from "@/lib/marketplace";
import { extractIndian10Digits } from "@/lib/marketplace-types";
import { computeShopAvailability } from "@/lib/shop-availability";
import { computePackLineTotal } from "@/lib/cart-utils";

function getVerifiedPhone(session: Awaited<ReturnType<typeof getCustomerSession>>): string | null {
  const first = session.verifiedPhones?.[0];
  if (!first) return null;
  const digits = extractIndian10Digits(first);
  return digits && digits.length === 10 ? digits : null;
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const scope = url.searchParams.get("scope") || "summary";
    const [rules, tiers, campaigns] = await Promise.all([
      getLoyaltyRules(),
      getMembershipTiers(),
      getActiveCampaigns(),
    ]);

    if (scope === "public") {
      return NextResponse.json({ rules, tiers, campaigns });
    }

    const session = await getCustomerSession();
    const phone10 = getVerifiedPhone(session);
    if (!phone10) {
      return NextResponse.json(
        { authenticated: false, rules, tiers, campaigns },
        { status: 200 }
      );
    }

    if (!isNeonConfigured()) {
      return NextResponse.json(
        { error: "Loyalty database is not configured yet." },
        { status: 503 }
      );
    }

    await ensureLoyaltySchema();
    const sql = getAdminSql();
    const acct = await ensureCustomerLoyaltyAccount(phone10, session.customerName);
    const tierState = resolveMembershipTier(acct.tierSpend12m, acct.tierOrders12m, tiers);

    const [txRows, refRows, histRows, favRows, listRows, schedRows, prefRows] = await Promise.all([
      sql`
        SELECT id, order_id, tx_type, points, rupee_value, status, note, expires_at, created_at
        FROM loyalty_transactions
        WHERE customer_phone = ${phone10}
        ORDER BY created_at DESC
        LIMIT 50
      `,
      sql`
        SELECT id, code, status, referrer_reward_points, referred_reward_points, fraud_status, created_at, rewarded_at
        FROM referrals
        WHERE referrer_phone = ${phone10}
        ORDER BY created_at DESC
        LIMIT 30
      `,
      sql`
        SELECT id, old_tier, new_tier, reason, created_at
        FROM membership_history
        WHERE customer_phone = ${phone10}
        ORDER BY created_at DESC
        LIMIT 15
      `,
      sql`
        SELECT id, target_type, target_id, notify_restock, notify_price_drop, target_price, created_at
        FROM customer_favourites
        WHERE customer_phone = ${phone10}
        ORDER BY created_at DESC
      `,
      sql`
        SELECT id, name, items, updated_at
        FROM shopping_lists
        WHERE customer_phone = ${phone10}
        ORDER BY updated_at DESC
      `,
      sql`
        SELECT *
        FROM scheduled_orders
        WHERE customer_phone = ${phone10} AND status <> 'cancelled'
        ORDER BY created_at DESC
      `,
      sql`
        SELECT * FROM notification_preferences WHERE customer_phone = ${phone10} LIMIT 1
      `,
    ]);

    const pref = prefRows[0];
    return NextResponse.json({
      authenticated: true,
      rules,
      tiers,
      campaigns,
      account: acct,
      tierProgress: {
        current: tierState.current,
        next: tierState.next,
        progressPct: tierState.progressPct,
      },
      transactions: txRows,
      referrals: refRows,
      membershipHistory: histRows,
      favourites: favRows,
      shoppingLists: listRows,
      scheduledOrders: schedRows,
      notificationPrefs: {
        inAppEnabled: pref ? Boolean(pref.in_app_enabled) : true,
        emailEnabled: pref ? Boolean(pref.email_enabled) : true,
        smsEnabled: pref ? Boolean(pref.sms_enabled) : false,
        whatsappEnabled: pref ? Boolean(pref.whatsapp_enabled) : false,
        orderUpdates: pref ? Boolean(pref.order_updates) : true,
        rewardAlerts: pref ? Boolean(pref.reward_alerts) : true,
        restockAlerts: pref ? Boolean(pref.restock_alerts) : true,
        priceDropAlerts: pref ? Boolean(pref.price_drop_alerts) : true,
        offerAlerts: pref ? Boolean(pref.offer_alerts) : false,
        weeklyCap: pref ? Number(pref.weekly_cap || 4) : 4,
      },
    });
  } catch {
    return NextResponse.json({ error: "Could not load loyalty wallet." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || "");
    const session = await getCustomerSession();
    const phone10 = getVerifiedPhone(session);

    if (!phone10) {
      return NextResponse.json(
        { error: "Please sign in with your verified mobile number first." },
        { status: 401 }
      );
    }

    if (!isNeonConfigured()) {
      return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
    }

    await ensureLoyaltySchema();
    const sql = getAdminSql();

    if (action === "preview_redeem") {
      const rules = await getLoyaltyRules();
      const acct = await ensureCustomerLoyaltyAccount(phone10, session.customerName);
      const result = validatePointsRedemption({
        requestedPoints: Number(body.points || 0),
        accountBalance: acct.pointsBalance,
        orderSubtotal: Number(body.orderSubtotal || 0),
        rules,
        isSuspended: acct.isSuspended,
        hasCouponApplied: Boolean(body.hasCouponApplied),
      });
      return NextResponse.json(result);
    }

    if (action === "claim_referral") {
      const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
      const ua = request.headers.get("user-agent") || "";
      const res = await claimReferralIdempotent({
        referrerCode: String(body.code || ""),
        referredPhone: phone10,
        deviceHash: hashSignal(`${ua}:${String(body.deviceId || "")}`),
        ipHash: hashSignal(ip),
      });
      if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
      return NextResponse.json({ ok: true, fraudFlagged: Boolean(res.fraudFlagged) });
    }

    if (action === "save_birthday") {
      const mmdd = String(body.birthdayMmdd || "").trim();
      if (mmdd && !/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(mmdd)) {
        return NextResponse.json({ error: "Use MM-DD format (e.g. 05-14)." }, { status: 400 });
      }
      await ensureCustomerLoyaltyAccount(phone10, session.customerName);
      await sql`
        UPDATE loyalty_accounts SET birthday_mmdd = ${mmdd || null}, updated_at = NOW()
        WHERE customer_phone = ${phone10}
      `;
      return NextResponse.json({ ok: true, birthdayMmdd: mmdd || null });
    }

    if (action === "toggle_favourite") {
      const targetType = body.targetType === "shop" ? "shop" : "product";
      const targetId = String(body.targetId || "").trim();
      if (!targetId) return NextResponse.json({ error: "targetId required." }, { status: 400 });

      const remove = Boolean(body.remove);
      if (remove) {
        await sql`
          DELETE FROM customer_favourites
          WHERE customer_phone = ${phone10} AND target_type = ${targetType} AND target_id = ${targetId}
        `;
        return NextResponse.json({ ok: true, saved: false });
      }

      const notifyRestock = Boolean(body.notifyRestock);
      const notifyPriceDrop = Boolean(body.notifyPriceDrop);
      const targetPrice =
        typeof body.targetPrice === "number" && body.targetPrice > 0
          ? body.targetPrice
          : null;
      await sql`
        INSERT INTO customer_favourites (id, customer_phone, target_type, target_id, notify_restock, notify_price_drop, target_price)
        VALUES (${`fav_${crypto.randomUUID()}`}, ${phone10}, ${targetType}, ${targetId}, ${notifyRestock}, ${notifyPriceDrop}, ${targetPrice})
        ON CONFLICT (customer_phone, target_type, target_id) DO UPDATE SET
          notify_restock = EXCLUDED.notify_restock,
          notify_price_drop = EXCLUDED.notify_price_drop,
          target_price = COALESCE(EXCLUDED.target_price, customer_favourites.target_price)
      `;
      return NextResponse.json({ ok: true, saved: true });
    }

    if (action === "save_shopping_list") {
      const id = typeof body.id === "string" && body.id.trim() ? body.id.trim() : `sl_${crypto.randomUUID()}`;
      const name = String(body.name || "Weekly List").trim().slice(0, 80);
      const items = Array.isArray(body.items) ? body.items.slice(0, 30) : [];
      await sql`
        INSERT INTO shopping_lists (id, customer_phone, name, items)
        VALUES (${id}, ${phone10}, ${name}, ${JSON.stringify(items)}::jsonb)
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          items = EXCLUDED.items,
          updated_at = NOW()
        WHERE shopping_lists.customer_phone = ${phone10}
      `;
      return NextResponse.json({ ok: true, id });
    }

    if (action === "delete_shopping_list") {
      const id = String(body.id || "").trim();
      await sql`DELETE FROM shopping_lists WHERE id = ${id} AND customer_phone = ${phone10}`;
      return NextResponse.json({ ok: true });
    }

    if (action === "create_scheduled_order") {
      const shopId = String(body.shopId || "").trim();
      const productId = String(body.productId || "").trim();
      const state = await readMarketplace();
      const product = state.products.find((p) => p.id === productId && p.shopId === shopId);
      if (!product) {
        return NextResponse.json({ error: "Product not found for this shop." }, { status: 404 });
      }
      const id = `so_${crypto.randomUUID()}`;
      const freq = ["weekly", "twice_weekly", "biweekly", "monthly"].includes(String(body.frequency))
        ? String(body.frequency)
        : "weekly";
      const fulfillment = body.fulfillmentType === "pickup" ? "pickup" : "delivery";
      const weightGrams = Math.max(250, Math.min(5000, Math.round(Number(body.weightGrams || 500))));
      const cutStyle = String(body.cutStyle || product.cutOptions[0] || "Curry Cut").slice(0, 60);
      const preferredDay = String(body.preferredDay || "Sunday").slice(0, 20);
      const nextDate = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);

      await sql`
        INSERT INTO scheduled_orders (
          id, customer_phone, shop_id, product_id, product_name, cut_style, weight_grams,
          fulfillment_type, frequency, preferred_day, status, next_run_date
        ) VALUES (
          ${id}, ${phone10}, ${shopId}, ${product.id}, ${product.name}, ${cutStyle}, ${weightGrams},
          ${fulfillment}, ${freq}, ${preferredDay}, 'active', ${nextDate}
        )
      `;
      return NextResponse.json({ ok: true, id, note: "Reminder scheduled — no automatic payment will be charged." });
    }

    if (action === "update_scheduled_order") {
      const id = String(body.id || "").trim();
      const op = String(body.op || "");
      if (op === "pause") {
        await sql`UPDATE scheduled_orders SET status = 'paused', updated_at = NOW() WHERE id = ${id} AND customer_phone = ${phone10}`;
      } else if (op === "resume") {
        await sql`UPDATE scheduled_orders SET status = 'active', updated_at = NOW() WHERE id = ${id} AND customer_phone = ${phone10}`;
      } else if (op === "skip_next") {
        await sql`UPDATE scheduled_orders SET skip_next = TRUE, updated_at = NOW() WHERE id = ${id} AND customer_phone = ${phone10}`;
      } else if (op === "cancel") {
        await sql`UPDATE scheduled_orders SET status = 'cancelled', updated_at = NOW() WHERE id = ${id} AND customer_phone = ${phone10}`;
      } else if (op === "schedule") {
        const freq = ["weekly", "twice_weekly", "biweekly", "monthly"].includes(String(body.frequency))
          ? String(body.frequency)
          : "weekly";
        const preferredDay = String(body.preferredDay || "Sunday").slice(0, 20);
        await sql`UPDATE scheduled_orders SET frequency = ${freq}, preferred_day = ${preferredDay}, updated_at = NOW() WHERE id = ${id} AND customer_phone = ${phone10}`;
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "save_notification_prefs") {
      const cap = Math.max(0, Math.min(20, Math.round(Number(body.weeklyCap ?? 4))));
      await sql`
        INSERT INTO notification_preferences (
          customer_phone, in_app_enabled, email_enabled, sms_enabled, whatsapp_enabled,
          order_updates, reward_alerts, restock_alerts, price_drop_alerts, offer_alerts, weekly_cap, updated_at
        ) VALUES (
          ${phone10},
          ${Boolean(body.inAppEnabled)},
          ${Boolean(body.emailEnabled)},
          ${Boolean(body.smsEnabled)},
          ${Boolean(body.whatsappEnabled)},
          ${Boolean(body.orderUpdates)},
          ${Boolean(body.rewardAlerts)},
          ${Boolean(body.restockAlerts)},
          ${Boolean(body.priceDropAlerts)},
          ${Boolean(body.offerAlerts)},
          ${cap},
          NOW()
        )
        ON CONFLICT (customer_phone) DO UPDATE SET
          in_app_enabled = EXCLUDED.in_app_enabled,
          email_enabled = EXCLUDED.email_enabled,
          sms_enabled = EXCLUDED.sms_enabled,
          whatsapp_enabled = EXCLUDED.whatsapp_enabled,
          order_updates = EXCLUDED.order_updates,
          reward_alerts = EXCLUDED.reward_alerts,
          restock_alerts = EXCLUDED.restock_alerts,
          price_drop_alerts = EXCLUDED.price_drop_alerts,
          offer_alerts = EXCLUDED.offer_alerts,
          weekly_cap = EXCLUDED.weekly_cap,
          updated_at = NOW()
      `;
      return NextResponse.json({ ok: true });
    }

    if (action === "reorder_check") {
      const orderId = String(body.orderId || "").trim();
      const state = await readMarketplace();
      const ord = state.orders.find(
        (o) =>
          o.id === orderId &&
          (session.orderIds.includes(o.id) || extractIndian10Digits(o.customerPhone || "") === phone10)
      );
      if (!ord) return NextResponse.json({ error: "Order not found." }, { status: 404 });

      const shop = state.shops.find((s) => s.id === ord.shopId);
      const shopOpen = shop ? computeShopAvailability(shop, new Date()).isOpen : false;
      const availableItems = [];
      const unavailableItems = [];

      for (const line of ord.items) {
        const liveProd = state.products.find((p) => p.id === line.productId && p.shopId === ord.shopId);
        if (!liveProd || !liveProd.inStock) {
          unavailableItems.push({ name: line.name, reason: "Currently out of stock" });
        } else {
          availableItems.push({
            productId: liveProd.id,
            name: liveProd.name,
            cutStyle: line.cutStyle,
            weightGrams: line.weightGrams,
            livePrice: computePackLineTotal(liveProd, line.weightGrams),
            oldPrice: line.lineTotal,
          });
        }
      }
      return NextResponse.json({
        shopId: ord.shopId,
        shopName: shop?.name || ord.shopName,
        shopOpen,
        availableItems,
        unavailableItems,
      });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Loyalty action failed." }, { status: 500 });
  }
}
