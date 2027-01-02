import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  ensureCommerceV3Schema,
  generateReferralCode,
  notifyEvent,
} from "@/lib/commerce-v3-db";
import { validateOfferCalculation } from "@/lib/ads-templates";
import { getAdminSql } from "@/lib/admin-db";
import { getAdminSession } from "@/lib/admin-auth";
import { readMarketplace, mutateMarketplace } from "@/lib/marketplace";
import { getAuthenticatedOwner } from "@/lib/owner-auth";
import { getCustomerSession } from "@/lib/customer-session";
import { extractIndian10Digits } from "@/lib/marketplace-types";
import { sanitizeCustomPacks } from "@/lib/cart-utils";

export async function GET(request: Request) {
  try {
    await ensureCommerceV3Schema();
    const sql = getAdminSql();
    const url = new URL(request.url);
    const mode = url.searchParams.get("mode") || "product_meta";
    const shopId = url.searchParams.get("shopId")?.trim() || null;

    const [state, adminSess] = await Promise.all([
      readMarketplace(),
      getAdminSession().catch(() => null),
    ]);
    const owner = await getAuthenticatedOwner(state);
    const isAdmin = Boolean(adminSess && adminSess.user.aal === "aal2");
    const isShopOwner = Boolean(owner && (!shopId || owner.shopId === shopId));

    if (mode === "product_meta") {
      const rows = shopId
        ? await sql`SELECT * FROM product_commerce_settings WHERE shop_id = ${shopId}`
        : await sql`SELECT * FROM product_commerce_settings`;

      // SECURITY: Never expose owner-private cost_price_per_kg to public/customers!
      const safeRows = rows.map((r) => {
        const canSeeCost = isAdmin || (owner && owner.shopId === String(r.shop_id));
        if (canSeeCost) return r;
        const copy = { ...r };
        delete copy.cost_price_per_kg;
        return copy;
      });
      return NextResponse.json({ items: safeRows });
    }

    if (mode === "delivery_zones") {
      const rows = shopId
        ? await sql`SELECT * FROM shop_delivery_zones WHERE shop_id = ${shopId} ORDER BY min_km ASC, created_at ASC`
        : await sql`SELECT * FROM shop_delivery_zones WHERE is_active = TRUE ORDER BY min_km ASC`;
      return NextResponse.json({ zones: rows });
    }

    if (mode === "loyalty_summary") {
      const custSession = await getCustomerSession();
      const requestedPhone = extractIndian10Digits(url.searchParams.get("phone") || "");
      const verifiedSet = new Set((custSession.verifiedPhones || []).map((p) => extractIndian10Digits(p)));
      const phone10 = requestedPhone || (custSession.verifiedPhones?.[0] ? extractIndian10Digits(custSession.verifiedPhones[0]) : "");
      if (!phone10) {
        return NextResponse.json({ pointsBalance: 0, lifetimeEarned: 0, referralCode: null, transactions: [] });
      }
      // SECURITY: Prevent reading another customer's loyalty balance/transactions (IDOR fix).
      if (!isAdmin && !verifiedSet.has(phone10)) {
        return NextResponse.json({ error: "Unauthorized — verify your phone number to view rewards." }, { status: 401 });
      }
      const code = generateReferralCode(phone10);
      await sql`
        INSERT INTO referral_codes (code, customer_phone)
        VALUES (${code}, ${phone10})
        ON CONFLICT (customer_phone) DO NOTHING
      `;
      const [acctRows, txRows, codeRows] = await Promise.all([
        sql`SELECT * FROM loyalty_accounts WHERE customer_phone = ${phone10} LIMIT 1`,
        sql`SELECT id, tx_type, points, note, created_at FROM loyalty_transactions WHERE customer_phone = ${phone10} ORDER BY created_at DESC LIMIT 20`,
        sql`SELECT code FROM referral_codes WHERE customer_phone = ${phone10} LIMIT 1`,
      ]);
      return NextResponse.json({
        pointsBalance: Number(acctRows[0]?.points_balance || 0),
        lifetimeEarned: Number(acctRows[0]?.lifetime_points_earned || 0),
        referralCode: String(codeRows[0]?.code || code),
        transactions: txRows,
      });
    }

    if (mode === "validate_coupon") {
      const code = (url.searchParams.get("code") || "").trim().toUpperCase();
      const subtotal = Math.max(0, Number(url.searchParams.get("subtotal") || 0));
      const phone10 = extractIndian10Digits(url.searchParams.get("phone") || "") || "";
      const categorySlug = url.searchParams.get("category") || undefined;
      const productIdsRaw = url.searchParams.get("productIds") || "";
      const productIds = productIdsRaw
        ? productIdsRaw.split(",").map((x) => x.trim()).filter(Boolean)
        : undefined;
      const hasExistingDiscount = url.searchParams.get("hasExistingDiscount") === "true";
      if (!code) return NextResponse.json({ valid: false, error: "Enter a coupon code." });
      const rows = await sql`
        SELECT * FROM v3_coupons WHERE UPPER(code) = ${code} LIMIT 1
      `;
      if (rows.length === 0) {
        return NextResponse.json({ valid: false, error: "Invalid coupon code." });
      }
      const c = rows[0] as Record<string, unknown>;
      let customerRedemptionCount = 0;
      if (phone10) {
        const usedByCust = await sql`
          SELECT COUNT(*)::int AS cnt FROM v3_coupon_redemptions
          WHERE UPPER(code) = ${code} AND customer_phone = ${phone10}
        `;
        customerRedemptionCount = Number(usedByCust[0]?.cnt || 0);
      }
      const result = validateOfferCalculation(
        {
          code: String(c.code),
          shop_id: c.shop_id ? String(c.shop_id) : null,
          funding_source: c.funding_source ? String(c.funding_source) : "partner_funded",
          discount_type: String(c.discount_type),
          discount_value: Number(c.discount_value || 0),
          max_discount: c.max_discount !== null && c.max_discount !== undefined ? Number(c.max_discount) : null,
          min_order_value: Number(c.min_order_value || 0),
          global_limit: c.global_limit !== null && c.global_limit !== undefined ? Number(c.global_limit) : null,
          used_count: Number(c.used_count || 0),
          per_customer_limit: Number(c.per_customer_limit || 1),
          valid_from: c.valid_from ? String(c.valid_from) : null,
          valid_until: c.valid_until ? String(c.valid_until) : null,
          is_active: Boolean(c.is_active),
          category_slug: c.category_slug ? String(c.category_slug) : null,
          applies_to_product_ids: Array.isArray(c.applies_to_product_ids_json)
            ? (c.applies_to_product_ids_json as string[])
            : [],
          first_order_only: Boolean(c.first_order_only),
          free_delivery: Boolean(c.free_delivery),
          stackable: Boolean(c.stackable),
        },
        {
          code,
          shopId,
          categorySlug,
          productIds,
          subtotal,
          hasExistingDiscount,
          customerRedemptionCount,
        }
      );
      if (!result.valid) {
        return NextResponse.json({ valid: false, error: result.error });
      }
      return NextResponse.json({
        valid: true,
        code: result.code,
        discount: result.discountAmount,
        freeDelivery: result.freeDelivery,
        finalSubtotal: result.finalSubtotal,
        fundingSource: result.fundingSource,
        termsText: c.terms_text ? String(c.terms_text) : null,
      });
    }

    if (mode === "coupons_list") {
      if (!isAdmin && !isShopOwner) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      const rows = isAdmin
        ? await sql`SELECT * FROM v3_coupons ORDER BY created_at DESC LIMIT 100`
        : await sql`SELECT * FROM v3_coupons WHERE shop_id = ${owner!.shopId} ORDER BY created_at DESC LIMIT 50`;
      return NextResponse.json({ coupons: rows });
    }

    return NextResponse.json({ error: "Unsupported mode." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Commerce service unavailable." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureCommerceV3Schema();
    const sql = getAdminSql();
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || "");

    // Public-safe referral claim (blocks self-referral!)
    if (action === "claim_referral") {
      const code = String(body.code || "").trim().toUpperCase();
      const referredPhone = extractIndian10Digits(String(body.customerPhone || ""));
      if (!code || !referredPhone) {
        return NextResponse.json({ error: "Enter valid code & 10-digit phone." }, { status: 400 });
      }
      const rc = await sql`SELECT customer_phone FROM referral_codes WHERE UPPER(code) = ${code} LIMIT 1`;
      if (rc.length === 0) return NextResponse.json({ error: "Referral code not found." }, { status: 404 });
      const referrerPhone = String(rc[0].customer_phone);
      if (referrerPhone === referredPhone) {
        return NextResponse.json({ error: "Self-referral is not allowed." }, { status: 400 });
      }
      const id = `ref_${crypto.randomUUID()}`;
      await sql`
        INSERT INTO referrals (id, referrer_phone, referred_phone, code, status, reward_points)
        VALUES (${id}, ${referrerPhone}, ${referredPhone}, ${code}, 'pending', 50)
        ON CONFLICT (referred_phone) DO NOTHING
      `;
      return NextResponse.json({ ok: true, message: "Referral linked! Points unlock after first paid order." });
    }

    // All remaining actions require verified Shop Owner or AAL2 Admin
    const [state, adminSess] = await Promise.all([
      readMarketplace(),
      getAdminSession().catch(() => null),
    ]);
    const owner = await getAuthenticatedOwner(state);
    const isAdmin = Boolean(adminSess && adminSess.user.aal === "aal2");
    if (!owner && !isAdmin) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    const effectiveShopId = isAdmin && body.shopId ? String(body.shopId) : owner?.shopId || String(body.shopId || "");
    if (!effectiveShopId) {
      return NextResponse.json({ error: "shopId required." }, { status: 400 });
    }

    if (action === "save_product_meta") {
      const productId = String(body.productId || "").trim();
      if (!productId) return NextResponse.json({ error: "productId required." }, { status: 400 });
      const pricingMode = body.pricingMode === "custom_packs" ? "custom_packs" : "per_kg";
      const price1kg = Math.max(1, Number(body.price1kg || body.pricePerKg || 450));
      const price500g =
        pricingMode === "custom_packs" && body.price500g !== undefined && body.price500g !== null
          ? Math.max(1, Number(body.price500g))
          : Math.round(price1kg / 2);
      const price250g =
        pricingMode === "custom_packs" && body.price250g !== undefined && body.price250g !== null
          ? Math.max(1, Number(body.price250g))
          : Math.round(price1kg / 4);
      const displayUnit =
        body.displayUnit === "250g" || body.displayUnit === "500g" ? body.displayUnit : "1kg";
      const costPrice =
        body.costPricePerKg === null || body.costPricePerKg === undefined || body.costPricePerKg === ""
          ? null
          : Math.max(0, Number(body.costPricePerKg));
      const cleaningFee = Math.max(0, Number(body.cleaningFeePerKg || 0));
      const yieldPct = Math.min(100, Math.max(25, Number(body.cleanedYieldPct || 70)));
      const stockMode = body.stockTrackingMode === "weight_based" ? "weight_based" : "status_only";
      const availGrams =
        body.availableStockGrams === null || body.availableStockGrams === undefined || body.availableStockGrams === ""
          ? null
          : Math.max(0, Math.round(Number(body.availableStockGrams)));
      const threshold = Math.max(250, Math.round(Number(body.lowStockThresholdGrams || 2000)));
      let stockStatus =
        body.stockStatus === "limited" || body.stockStatus === "sold_out"
          ? body.stockStatus
          : "available";
      if (stockMode === "weight_based" && availGrams !== null) {
        stockStatus = availGrams <= 0 ? "sold_out" : availGrams <= threshold ? "limited" : "available";
      }

      const customPacks = sanitizeCustomPacks(body.customPacks);

      await sql`
        INSERT INTO product_commerce_settings (
          product_id, shop_id, pricing_mode, allow_250g, allow_500g, allow_1kg,
          price_250g, price_500g, price_1kg, display_unit, cost_price_per_kg,
          cleaning_fee_per_kg, cleaned_yield_pct, stock_status, stock_tracking_mode,
          available_stock_grams, low_stock_threshold_grams, tomorrow_preorder_limit_grams,
          catalog_info_id, custom_packs_json, price_updated_at, stock_updated_at
        ) VALUES (
          ${productId}, ${effectiveShopId}, ${pricingMode},
          ${body.allow250g !== false}, ${body.allow500g !== false}, ${body.allow1kg !== false},
          ${price250g}, ${price500g}, ${price1kg}, ${displayUnit}, ${costPrice},
          ${cleaningFee}, ${yieldPct}, ${stockStatus}, ${stockMode},
          ${availGrams}, ${threshold},
          ${body.tomorrowPreorderLimitGrams ? Math.max(0, Math.round(Number(body.tomorrowPreorderLimitGrams))) : null},
          ${body.catalogInfoId ? String(body.catalogInfoId) : null},
          ${JSON.stringify(customPacks)}::jsonb, NOW(), NOW()
        )
        ON CONFLICT (product_id) DO UPDATE SET
          pricing_mode = EXCLUDED.pricing_mode,
          allow_250g = EXCLUDED.allow_250g,
          allow_500g = EXCLUDED.allow_500g,
          allow_1kg = EXCLUDED.allow_1kg,
          price_250g = EXCLUDED.price_250g,
          price_500g = EXCLUDED.price_500g,
          price_1kg = EXCLUDED.price_1kg,
          display_unit = EXCLUDED.display_unit,
          cost_price_per_kg = EXCLUDED.cost_price_per_kg,
          cleaning_fee_per_kg = EXCLUDED.cleaning_fee_per_kg,
          cleaned_yield_pct = EXCLUDED.cleaned_yield_pct,
          stock_status = EXCLUDED.stock_status,
          stock_tracking_mode = EXCLUDED.stock_tracking_mode,
          available_stock_grams = EXCLUDED.available_stock_grams,
          low_stock_threshold_grams = EXCLUDED.low_stock_threshold_grams,
          tomorrow_preorder_limit_grams = EXCLUDED.tomorrow_preorder_limit_grams,
          catalog_info_id = COALESCE(EXCLUDED.catalog_info_id, product_commerce_settings.catalog_info_id),
          custom_packs_json = EXCLUDED.custom_packs_json,
          price_updated_at = NOW(),
          stock_updated_at = NOW()
      `;

      // Keep storefront marketplace product synced with full customizable pack prices
      await mutateMarketplace((latest) => ({
        ...latest,
        products: latest.products.map((p) =>
          p.id !== productId || p.shopId !== effectiveShopId
            ? p
            : {
                ...p,
                pricePerKg: price1kg,
                pricingMode,
                allow250g: body.allow250g !== false,
                allow500g: body.allow500g !== false,
                allow1kg: body.allow1kg !== false,
                price250g,
                price500g,
                price1kg,
                displayUnit,
                customPacks,
                inStock: stockStatus !== "sold_out",
                ...(availGrams !== null ? { stockGrams: availGrams } : {}),
              }
        ),
      })).catch(() => {});

      return NextResponse.json({
        ok: true,
        stockStatus,
        pricingMode,
        allow250g: body.allow250g !== false,
        allow500g: body.allow500g !== false,
        allow1kg: body.allow1kg !== false,
        price250g,
        price500g,
        price1kg,
        displayUnit,
        customPacks,
      });
    }

    if (action === "adjust_stock") {
      const productId = String(body.productId || "").trim();
      const productName = String(body.productName || "Fish item");
      if (!productId) return NextResponse.json({ error: "productId required." }, { status: 400 });

      const curRows = await sql`
        SELECT * FROM product_commerce_settings WHERE product_id = ${productId} LIMIT 1
      `;
      const cur = curRows[0];
      const threshold = Number(cur?.low_stock_threshold_grams || 2000);
      let nextGrams =
        cur?.available_stock_grams !== null && cur?.available_stock_grams !== undefined
          ? Number(cur.available_stock_grams)
          : Number(body.currentStockGrams || 0);
      let nextStatus = cur?.stock_status ? String(cur.stock_status) : "available";
      const nextMode =
        body.stockTrackingMode === "weight_based"
          ? "weight_based"
          : String(cur?.stock_tracking_mode || "status_only");

      if (body.deltaGrams !== undefined) {
        nextGrams = Math.max(0, nextGrams + Math.round(Number(body.deltaGrams)));
        nextStatus = nextGrams <= 0 ? "sold_out" : nextGrams <= threshold ? "limited" : "available";
      } else if (body.setGrams !== undefined) {
        nextGrams = Math.max(0, Math.round(Number(body.setGrams)));
        nextStatus = nextGrams <= 0 ? "sold_out" : nextGrams <= threshold ? "limited" : "available";
      } else if (body.stockStatus === "available" || body.stockStatus === "limited" || body.stockStatus === "sold_out") {
        nextStatus = body.stockStatus;
      }

      await sql`
        INSERT INTO product_commerce_settings (
          product_id, shop_id, stock_status, stock_tracking_mode, available_stock_grams, low_stock_threshold_grams, stock_updated_at
        ) VALUES (
          ${productId}, ${effectiveShopId}, ${nextStatus}, ${nextMode}, ${nextGrams}, ${threshold}, NOW()
        )
        ON CONFLICT (product_id) DO UPDATE SET
          stock_status = EXCLUDED.stock_status,
          stock_tracking_mode = EXCLUDED.stock_tracking_mode,
          available_stock_grams = EXCLUDED.available_stock_grams,
          stock_updated_at = NOW()
      `;

      await mutateMarketplace((latest) => ({
        ...latest,
        products: latest.products.map((p) =>
          p.id !== productId || p.shopId !== effectiveShopId
            ? p
            : { ...p, inStock: nextStatus !== "sold_out", stockGrams: nextGrams }
        ),
      })).catch(() => {});

      // Single deduplicated low-stock alert per product per day
      if (nextStatus === "limited" || nextStatus === "sold_out") {
        await notifyEvent({
          recipientRole: "shop_owner",
          shopId: effectiveShopId,
          title: nextStatus === "sold_out" ? `${productName} Sold Out` : `Low Stock: ${productName}`,
          body:
            nextStatus === "sold_out"
              ? `${productName} is marked Sold Out on your live storefront.`
              : `Only ${(nextGrams / 1000).toFixed(1)} kg remaining for ${productName}.`,
          type: "no_items",
          priority: "normal",
          actionUrl: "/partner",
          eventKey: `stock_${effectiveShopId}_${productId}_${nextStatus}_${new Date().toISOString().slice(0, 10)}`,
        });
      }

      return NextResponse.json({ ok: true, stockStatus: nextStatus, availableStockGrams: nextGrams });
    }

    if (action === "bulk_reset_stock") {
      const defaultGrams = Math.max(0, Math.round(Number(body.defaultGrams || 10000)));
      await sql`
        UPDATE product_commerce_settings
        SET stock_status = 'available', available_stock_grams = ${defaultGrams}, stock_updated_at = NOW()
        WHERE shop_id = ${effectiveShopId}
      `;
      await mutateMarketplace((latest) => ({
        ...latest,
        products: latest.products.map((p) =>
          p.shopId !== effectiveShopId ? p : { ...p, inStock: true, stockGrams: defaultGrams }
        ),
      })).catch(() => {});
      return NextResponse.json({ ok: true });
    }

    if (action === "save_delivery_zone") {
      const id = body.id ? String(body.id) : `dz_${crypto.randomUUID()}`;
      const zoneName = String(body.zoneName || "").trim();
      if (!zoneName) return NextResponse.json({ error: "Zone name required." }, { status: 400 });
      await sql`
        INSERT INTO shop_delivery_zones (
          id, shop_id, zone_name, zone_type, min_km, max_km, area_or_pincode,
          delivery_fee, min_order_value, free_above_amount, peak_surcharge_enabled,
          peak_surcharge_amount, is_active
        ) VALUES (
          ${id}, ${effectiveShopId}, ${zoneName},
          ${body.zoneType === "area" || body.zoneType === "pincode" ? body.zoneType : "distance"},
          ${Math.max(0, Number(body.minKm || 0))}, ${Math.max(0, Number(body.maxKm || 5))},
          ${body.areaOrPincode ? String(body.areaOrPincode).trim() : null},
          ${Math.max(0, Number(body.deliveryFee || 0))},
          ${Math.max(0, Number(body.minOrderValue || 0))},
          ${body.freeAboveAmount ? Math.max(0, Number(body.freeAboveAmount)) : null},
          ${Boolean(body.peakSurchargeEnabled)},
          ${Math.max(0, Number(body.peakSurchargeAmount || 0))},
          ${body.isActive !== false}
        )
        ON CONFLICT (id) DO UPDATE SET
          zone_name = EXCLUDED.zone_name,
          zone_type = EXCLUDED.zone_type,
          min_km = EXCLUDED.min_km,
          max_km = EXCLUDED.max_km,
          area_or_pincode = EXCLUDED.area_or_pincode,
          delivery_fee = EXCLUDED.delivery_fee,
          min_order_value = EXCLUDED.min_order_value,
          free_above_amount = EXCLUDED.free_above_amount,
          peak_surcharge_enabled = EXCLUDED.peak_surcharge_enabled,
          peak_surcharge_amount = EXCLUDED.peak_surcharge_amount,
          is_active = EXCLUDED.is_active
      `;
      return NextResponse.json({ ok: true, id });
    }

    if (action === "delete_delivery_zone" && body.id) {
      await sql`
        DELETE FROM shop_delivery_zones WHERE id = ${String(body.id)} AND shop_id = ${effectiveShopId}
      `;
      return NextResponse.json({ ok: true });
    }

    if (action === "log_actual_weight") {
      const orderId = String(body.orderId || "");
      const productId = String(body.productId || "");
      const orderedGrams = Math.max(1, Math.round(Number(body.orderedGrams || 500)));
      const actualGrams = Math.max(0, Math.round(Number(body.actualPackedGrams || orderedGrams)));
      const ratePerKg = Math.max(0, Number(body.ratePerKg || 0));
      const variancePct = Math.round(((actualGrams - orderedGrams) / orderedGrams) * 1000) / 10;
      const requiresConfirm = Math.abs(variancePct) > 5;
      const actualTotal = Math.round((actualGrams / 1000) * ratePerKg);
      const id = `adj_${crypto.randomUUID()}`;
      await sql`
        INSERT INTO order_item_scale_adjustments (
          id, order_id, shop_id, product_id, ordered_grams, actual_packed_grams,
          variance_pct, requires_customer_confirm, actual_line_total, note, updated_by
        ) VALUES (
          ${id}, ${orderId}, ${effectiveShopId}, ${productId}, ${orderedGrams}, ${actualGrams},
          ${variancePct}, ${requiresConfirm}, ${actualTotal},
          ${body.note ? String(body.note).slice(0, 240) : null},
          ${owner?.email || adminSess?.user.email || "owner"}
        )
      `;
      return NextResponse.json({ ok: true, id, variancePct, requiresConfirm, actualTotal });
    }

    if (action === "create_coupon") {
      const code = String(body.code || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
      if (code.length < 3) return NextResponse.json({ error: "Coupon code must be at least 3 characters." }, { status: 400 });
      // Strict funding-source rule: partners ALWAYS fund their own coupons!
      const fundingSource =
        isAdmin && body.fundingSource === "platform_funded" ? "platform_funded" : "partner_funded";
      const validFrom = body.validFrom ? new Date(String(body.validFrom)) : new Date();
      const validUntil = body.validUntil
        ? new Date(String(body.validUntil))
        : new Date(Date.now() + 30 * 86_400_000);
      if (!Number.isFinite(validFrom.getTime()) || !Number.isFinite(validUntil.getTime()) || validUntil <= validFrom) {
        return NextResponse.json({ error: "End date must be after start date." }, { status: 400 });
      }
      const productIds = Array.isArray(body.appliesToProductIds)
        ? body.appliesToProductIds.map((p) => String(p).trim()).filter(Boolean).slice(0, 50)
        : [];
      await sql`
        INSERT INTO v3_coupons (
          code, shop_id, funding_source, discount_type, discount_value, max_discount, min_order_value,
          global_limit, per_customer_limit, category_slug, applies_to_product_ids_json,
          campaign_type, first_order_only, free_delivery, stackable, terms_text,
          valid_from, valid_until, is_active
        ) VALUES (
          ${code}, ${isAdmin && body.platformWide ? null : effectiveShopId},
          ${fundingSource},
          ${body.discountType === "percent" ? "percent" : "flat"},
          ${Math.max(1, Number(body.discountValue || 50))},
          ${body.maxDiscount ? Math.max(1, Number(body.maxDiscount)) : null},
          ${Math.max(0, Number(body.minOrderValue || 0))},
          ${body.globalLimit ? Math.max(1, Math.round(Number(body.globalLimit))) : null},
          ${Math.max(1, Math.round(Number(body.perCustomerLimit || 1)))},
          ${body.categorySlug ? String(body.categorySlug).slice(0, 40) : null},
          ${JSON.stringify(productIds)}::jsonb,
          ${body.campaignType ? String(body.campaignType).slice(0, 40) : null},
          ${Boolean(body.firstOrderOnly)},
          ${Boolean(body.freeDelivery)},
          ${Boolean(body.stackable)},
          ${body.termsText ? String(body.termsText).trim().slice(0, 300) : null},
          ${validFrom.toISOString()},
          ${validUntil.toISOString()},
          TRUE
        )
        ON CONFLICT (code) DO UPDATE SET
          funding_source = EXCLUDED.funding_source,
          discount_type = EXCLUDED.discount_type,
          discount_value = EXCLUDED.discount_value,
          max_discount = EXCLUDED.max_discount,
          min_order_value = EXCLUDED.min_order_value,
          category_slug = EXCLUDED.category_slug,
          applies_to_product_ids_json = EXCLUDED.applies_to_product_ids_json,
          campaign_type = EXCLUDED.campaign_type,
          first_order_only = EXCLUDED.first_order_only,
          free_delivery = EXCLUDED.free_delivery,
          stackable = EXCLUDED.stackable,
          terms_text = EXCLUDED.terms_text,
          valid_from = EXCLUDED.valid_from,
          valid_until = EXCLUDED.valid_until,
          is_active = TRUE
        WHERE v3_coupons.shop_id = EXCLUDED.shop_id OR ${isAdmin}
      `;
      return NextResponse.json({ ok: true, code, fundingSource });
    }

    if (action === "toggle_coupon" && body.code) {
      await sql`
        UPDATE v3_coupons SET is_active = ${Boolean(body.isActive)}
        WHERE UPPER(code) = ${String(body.code).toUpperCase()}
          AND (shop_id = ${effectiveShopId} OR ${isAdmin})
      `;
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unsupported commerce action." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Could not process commerce request." }, { status: 500 });
  }
}
