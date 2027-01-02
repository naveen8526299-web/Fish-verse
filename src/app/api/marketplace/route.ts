import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  ALL_ITEM_CATEGORIES,
  BulkInquiry,
  calculateEtaAndFee,
  CART_UPSELL_ADDONS,
  CatchSubscription,
  CustomerSavedAddress,
  DeliveryBooking,
  DeliveryProvider,
  DeliverySettings,
  estimateNetYield,
  extractIndian10Digits,
  FishLibraryItem,
  formatIndianPhone,
  FreshnessClaim,
  ITEM_CATEGORY_META,
  isUuid,
  type ItemCategory,
  MarketplaceOffer,
  MarketplaceOrder,
  MarketplaceProduct,
  MarketplaceReview,
  mutateMarketplace,
  OrderLineItem,
  OrderStatus,
  PaymentMethod,
  readMarketplace,
  recommendProviderForDistance,
  signBillAccessToken,
  StockAlertRequest,
  WholesaleProfitBatch,
} from "@/lib/marketplace";
import { executeProviderBooking } from "@/lib/delivery-server";
import { getRoadDistanceWithFallback } from "@/lib/google-maps-server";
import { sanitizeCutOptions } from "@/lib/marketplace-types";
import { recordAdMetric } from "@/lib/categories-db";
import { computeAdEventKey } from "@/lib/ads-templates";
import { getAuthenticatedOwner, requireOwnerForShop } from "@/lib/owner-auth";
import { makePaymentEvent } from "@/lib/razorpay-server";
import {
  deleteNeonAddress,
  queryNeonShopOrders,
  syncNeonAddress,
  syncNeonOrderAndCustomer,
} from "@/lib/neon-db";
import {
  computeShopAvailability,
  DEFAULT_OPERATING_HOURS,
  summarizeOperatingHours,
  validateOperatingHours,
  type OperatingHours,
  type ShopOpenMode,
  type ShopStatusLog,
} from "@/lib/shop-availability";
import {
  computeSlotAvailabilityForDate,
  computeTomorrowTokenPlan,
  getIstTodayAndTomorrowIso,
  getPrior30dLowestPrice,
  resolveProductUnitPrice,
  type FulfillmentType,
  type PaymentPlan,
  type PaymentStage,
  type ShopTimeSlot,
} from "@/lib/time-slots";
import { raiseSecurityAlert } from "@/lib/admin-auth";
import {
  awardOrderRewardsIdempotent,
  claimReferralIdempotent,
  ensureCustomerLoyaltyAccount,
  getLoyaltyRules,
  redeemOrderPointsIdempotent,
  reverseOrderRewardsIdempotent,
  validatePointsRedemption,
} from "@/lib/loyalty-db";
import { getLegalComplianceSettings } from "@/lib/legal-db";
import { computePackLineTotal, sanitizeCustomPacks } from "@/lib/cart-utils";
import { DEFAULT_PLATFORM_ESCALATION_PHONE, normalizeIndianMobile } from "@/lib/phone";
import {
  attachCustomerSessionCookie,
  doesOrderBelongToCustomer,
  filterAddressesForCustomer,
  filterOrdersForCustomer,
  filterSubscriptionsForCustomer,
  getCustomerSession,
  maskOrderPiiForPublicTracking,
} from "@/lib/customer-session";

export async function GET(request: Request) {
  const state = await readMarketplace();
  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope");
  const lookupInvoice = searchParams.get("invoice")?.trim().toUpperCase();
  const lookupPhone = searchParams.get("phone")
    ? extractIndian10Digits(searchParams.get("phone") || "")
    : null;

  if (scope === "owner") {
    const auth = await requireOwnerForShop(state);
    if (!auth.ok) return auth.response;
    const sid = auth.owner.shopId;
    const hotOrders = state.orders.filter((o) => o.shopId === sid);
    let mergedOrders = hotOrders;
    try {
      const dbOrders = await queryNeonShopOrders(sid, 250);
      if (dbOrders.length > 0) {
        const seen = new Set(hotOrders.map((o) => o.id));
        mergedOrders = [...hotOrders, ...dbOrders.filter((o) => !seen.has(o.id))];
      }
    } catch {
      // Fallback to hotOrders
    }
    return NextResponse.json(
      {
        updatedAt: state.updatedAt,
        currentRole: auth.owner.role,
        shops: state.shops.filter((s) => s.id === sid),
        products: state.products.filter((p) => p.shopId === sid),
        offers: state.offers.filter((o) => o.shopId === sid),
        orders: mergedOrders,
        staffMembers: (state.staffMembers || [])
          .filter((s) => s.shopId === sid)
          .map(({ passwordHash: _pw, ...safe }) => safe),
        reviews: state.reviews.filter((r) => r.shopId === sid),
        addresses: [],
        paymentEvents: state.paymentEvents.filter((e) => e.shopId === sid),
        deliverySettings: state.deliverySettings.filter((d) => d.shopId === sid),
        deliveryBookings: state.deliveryBookings.filter((b) => b.shopId === sid),
        deliveryEvents: state.deliveryEvents.filter((e) => e.shopId === sid),
        wholesaleBatches: state.wholesaleBatches.filter((w) => w.shopId === sid),
        freshnessClaims: state.freshnessClaims.filter((c) => c.shopId === sid),
        bulkInquiries: state.bulkInquiries.filter((q) => q.shopId === sid),
        subscriptions: state.subscriptions.filter((s) => s.shopId === sid),
        stockAlerts: state.stockAlerts.filter((a) => a.shopId === sid),
        fishLibrary: state.fishLibrary.filter(
          (f) => f.status === "APPROVED" || f.submittedByShopId === sid
        ),
        shopStatusLogs: (state.shopStatusLogs || [])
          .filter((l) => l.shopId === sid)
          .slice(0, 20),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const session = await getCustomerSession();
  const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") || 20) || 20));
  const shopPageParam = searchParams.get("shopPage");
  const productPageParam = searchParams.get("productPage");
  const isCatalogOnly = searchParams.get("catalog") === "1";

  const shopPage = Math.max(1, Number(shopPageParam || 1) || 1);
  const productPage = Math.max(1, Number(productPageParam || 1) || 1);
  const shopStart = shopPageParam ? (shopPage - 1) * limit : 0;
  const prodStart = productPageParam ? (productPage - 1) * limit : 0;

  const liveShops = state.shops.filter((s) => s.status === "active" && !s.isDemo);
  const liveShopIds = new Set(liveShops.map((s) => s.id));
  const rawPagedShops = liveShops.slice(shopStart, shopPage * limit);

  const expiredShopIdsCache = (globalThis as typeof globalThis & {
    __fissoExpiredShopsCache?: { at: number; ids: Set<string> };
  }).__fissoExpiredShopsCache;
  let expiredShopIds = expiredShopIdsCache && Date.now() - expiredShopIdsCache.at < 60_000
    ? expiredShopIdsCache.ids
    : new Set<string>();
  if (!expiredShopIdsCache || Date.now() - expiredShopIdsCache.at >= 60_000) {
    expiredShopIds = new Set<string>();
    try {
      const { getAdminSql } = await import("@/lib/admin-db");
      const { deriveSubStatus } = await import("@/lib/partner-ops-db");
      const sql = getAdminSql();
      const subRows = await sql`
        SELECT id, is_lifetime_access, sub_status, current_period_end, grace_days
        FROM admin_ops_shops
        WHERE is_demo = FALSE
      `;
      for (const r of subRows) {
        const eff = deriveSubStatus({
          is_lifetime_access: Boolean(r.is_lifetime_access),
          sub_status: String(r.sub_status || "trial"),
          current_period_end: r.current_period_end ? String(r.current_period_end) : null,
          grace_days: Number(r.grace_days ?? 2),
        });
        if (eff === "expired") expiredShopIds.add(String(r.id));
      }
      (globalThis as typeof globalThis & {
        __fissoExpiredShopsCache?: { at: number; ids: Set<string> };
      }).__fissoExpiredShopsCache = { at: Date.now(), ids: expiredShopIds };
    } catch {
      // Gracefully skip if Neon ops table isn't initialized yet
    }
  }
  const reviewStatsByShop = new Map<string, { sum: number; count: number }>();
  for (const r of state.reviews) {
    if (r.isSample || !liveShopIds.has(r.shopId) || !r.rating || r.rating <= 0) continue;
    const cur = reviewStatsByShop.get(r.shopId) || { sum: 0, count: 0 };
    cur.sum += Number(r.rating);
    cur.count += 1;
    reviewStatsByShop.set(r.shopId, cur);
  }
  const pagedShops = rawPagedShops.map(({ lastStatusChangedBy: _by, ...s }) => {
    const rs = reviewStatsByShop.get(s.id);
    const genuineRating = rs && rs.count > 0 ? Math.round((rs.sum / rs.count) * 10) / 10 : 0;
    const genuineCount = rs ? rs.count : 0;
    const normalized = { ...s, rating: genuineRating, reviewCount: genuineCount };
    return expiredShopIds.has(s.id) ? { ...normalized, subscriptionExpired: true } : normalized;
  });

  const filterShopId = searchParams.get("shopId")?.trim();
  const liveProducts = state.products.filter((p) => liveShopIds.has(p.shopId));
  const sourceProducts = filterShopId
    ? liveProducts.filter((p) => p.shopId === filterShopId)
    : liveProducts;
  const pagedProducts = sourceProducts.slice(prodStart, productPage * limit);

  let lookupOrders: MarketplaceOrder[] | undefined;
  let unlockedOrderForCookie: MarketplaceOrder | undefined;
  if (!isCatalogOnly && lookupInvoice && lookupPhone) {
    lookupOrders = state.orders.filter(
      (o) =>
        o.invoiceNumber.toUpperCase() === lookupInvoice &&
        extractIndian10Digits(o.customerPhone) === lookupPhone
    );
    unlockedOrderForCookie = lookupOrders[0];
  } else if (!isCatalogOnly && (lookupInvoice || lookupPhone)) {
    lookupOrders = state.orders.filter((o) => {
      if (!doesOrderBelongToCustomer(o, session)) return false;
      const phoneMatch = lookupPhone
        ? extractIndian10Digits(o.customerPhone) === lookupPhone
        : true;
      const invMatch = lookupInvoice
        ? o.invoiceNumber.toUpperCase() === lookupInvoice
        : true;
      return phoneMatch && invMatch;
    });
  }

  const trackingOrder = !isCatalogOnly && lookupInvoice
    ? state.orders.find((o) => o.invoiceNumber.toUpperCase() === lookupInvoice)
    : undefined;
  const trackingBooking = trackingOrder
    ? state.deliveryBookings.find((b) => b.orderId === trackingOrder.id)
    : undefined;
  const authOwnerForTracking = trackingOrder ? await getAuthenticatedOwner(state) : null;
  const safeTrackingOrder = trackingOrder
    ? authOwnerForTracking?.shopId === trackingOrder.shopId
      ? trackingOrder
      : maskOrderPiiForPublicTracking(trackingOrder, session)
    : undefined;

  const res = NextResponse.json(
    {
      updatedAt: state.updatedAt,
      shops: pagedShops,
      products: pagedProducts,
      shopsTotal: liveShops.length,
      productsTotal: sourceProducts.length,
      pageLimit: limit,
      shopsHasMore: shopPage * limit < liveShops.length,
      productsHasMore: productPage * limit < sourceProducts.length,
      offers: state.offers.filter((o) => liveShopIds.has(o.shopId)),
      reviews: state.reviews.filter((r) => liveShopIds.has(r.shopId)),
      deliverySettings: state.deliverySettings.filter((d) => liveShopIds.has(d.shopId)),
      ...(isCatalogOnly
        ? {}
        : {
            orders: filterOrdersForCustomer(state.orders, session),
            addresses: filterAddressesForCustomer(state.addresses, session),
            subscriptions: filterSubscriptionsForCustomer(state.subscriptions, session),
            customerPrefs: {
              lang: session.lang === "ta" ? "ta" : "en",
              locationPrompted: Boolean(session.locationPrompted),
              areaLabel: session.areaLabel,
              lat: session.lat,
              lng: session.lng,
              pincode: session.pincode,
            },
          }),
      ...(lookupOrders ? { lookupOrders } : {}),
      ...(safeTrackingOrder
        ? {
            trackingOrder: safeTrackingOrder,
            trackingBooking: trackingBooking || null,
          }
        : {}),
    },
    {
      headers: {
        "Cache-Control": isCatalogOnly
          ? "public, s-maxage=15, stale-while-revalidate=30"
          : "private, no-store",
      },
    }
  );

  if (unlockedOrderForCookie) {
    // SECURITY: Unlock only the matched order ID — never bind phone into verifiedPhones from a lookup!
    attachCustomerSessionCookie(res, session, {
      orderId: unlockedOrderForCookie.id,
    });
  }

  return res;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const [state, customerSession] = await Promise.all([
      readMarketplace(),
      getCustomerSession(),
    ]);

    if (body.action === "create_order") {
      const shopId = String(body.shopId || "");
      const shop = state.shops.find((s) => s.id === shopId);
      if (!shop) {
        return NextResponse.json({ error: "Shop not found." }, { status: 404 });
      }

      const customerName = String(body.customerName || "").trim();
      if (customerName.length < 2) {
        return NextResponse.json(
          { error: "Please enter customer full name (at least 2 characters)." },
          { status: 400 }
        );
      }

      const digits = extractIndian10Digits(String(body.customerPhone || ""));
      if (!digits) {
        return NextResponse.json(
          { error: "Please enter a valid 10-digit Indian mobile / WhatsApp number." },
          { status: 400 }
        );
      }
      const customerPhone = formatIndianPhone(digits);

      let customerAltWhatsapp: string | undefined;
      if (typeof body.customerAltWhatsapp === "string" && body.customerAltWhatsapp.trim()) {
        const altDigits = extractIndian10Digits(body.customerAltWhatsapp);
        if (!altDigits) {
          return NextResponse.json(
            { error: "Alternate WhatsApp number must be a valid 10-digit mobile number." },
            { status: 400 }
          );
        }
        customerAltWhatsapp = formatIndianPhone(altDigits);
      }

      const isWalkIn = Boolean(body.isWalkIn);
      const dates = getIstTodayAndTomorrowIso(new Date());
      const requestedFulfillment: FulfillmentType =
        body.orderType === "Pickup" || body.fulfillmentType === "pickup" ? "pickup" : "delivery";
      const requestedDate =
        typeof body.scheduledDate === "string" && body.scheduledDate.trim()
          ? body.scheduledDate.trim()
          : typeof body.preOrderDate === "string" && body.preOrderDate.trim()
          ? body.preOrderDate.trim()
          : dates.todayIso;
      const isTomorrowOrder = requestedDate === dates.tomorrowIso;
      const isValidDate = requestedDate === dates.todayIso || isTomorrowOrder;
      if (!isWalkIn && !isValidDate) {
        return NextResponse.json(
          { error: "Only Today and Tomorrow (max 1 day early) are allowed for booking." },
          { status: 400 }
        );
      }

      if (!isWalkIn && requestedFulfillment === "delivery" && shop.allowDelivery === false) {
        return NextResponse.json(
          { error: `${shop.name} currently accepts Self-Pickup only.` },
          { status: 400 }
        );
      }
      if (!isWalkIn && requestedFulfillment === "pickup" && shop.allowPickup === false) {
        return NextResponse.json(
          { error: `${shop.name} currently accepts Home Delivery only.` },
          { status: 400 }
        );
      }

      // Resolve optional selective time slot & capacity check (auto-releasing expired holds)
      const availSlots = computeSlotAvailabilityForDate({
        shop,
        dateIso: requestedDate,
        fulfillmentType: requestedFulfillment,
        orders: state.orders,
      });
      const chosenSlot =
        typeof body.slotId === "string" && body.slotId.trim()
          ? availSlots.find((s) => s.id === body.slotId)
          : undefined;
      if (!isWalkIn && typeof body.slotId === "string" && body.slotId.trim()) {
        if (!chosenSlot) {
          return NextResponse.json({ error: "Selected time slot is no longer available." }, { status: 400 });
        }
        if (!chosenSlot.isAvailable) {
          return NextResponse.json(
            {
              error: chosenSlot.unavailableReason || "Selected time slot is full or closed.",
              code: "SLOT_UNAVAILABLE",
            },
            { status: 409 }
          );
        }
      }

      const rawItems = Array.isArray(body.items) ? body.items : [];
      if (rawItems.length === 0) {
        return NextResponse.json({ error: "Cart cannot be empty." }, { status: 400 });
      }

      const verifiedItems: OrderLineItem[] = [];
      const requestedGramsByProduct = new Map<string, number>();
      let subtotal = 0;

      for (const raw of rawItems) {
        const entry = raw as Record<string, unknown>;
        const product = state.products.find(
          (p) => p.id === entry.productId && p.shopId === shop.id
        );
        if (!product) {
          return NextResponse.json({ error: "Invalid product in order." }, { status: 400 });
        }
        const weightGrams = Math.max(
          100,
          Math.min(50000, Math.round(Number(entry.weightGrams || 500)))
        );
        // CRITICAL: Never allow ordering out-of-stock products or exceeding available stock.
        const totalRequested = (requestedGramsByProduct.get(product.id) || 0) + weightGrams;
        const availableGrams = Number(product.stockGrams ?? 0);
        if (!product.inStock || availableGrams <= 0) {
          return NextResponse.json(
            {
              error: `${product.name} is currently out of stock at ${shop.name}.`,
              code: "OUT_OF_STOCK",
            },
            { status: 409 }
          );
        }
        if (totalRequested > availableGrams) {
          const remainLabel =
            availableGrams >= 1000
              ? `${(availableGrams / 1000).toFixed(2).replace(/\.00$/, "")} kg`
              : `${availableGrams} g`;
          return NextResponse.json(
            {
              error: `Only ${remainLabel} of ${product.name} is left in stock.`,
              code: "INSUFFICIENT_STOCK",
              availableGrams,
            },
            { status: 409 }
          );
        }
        requestedGramsByProduct.set(product.id, totalRequested);
        const cutStyle = typeof entry.cutStyle === "string" ? entry.cutStyle.trim().slice(0, 80) : "";
        if (product.requireCutSelection && product.cutOptions.length > 0 && !cutStyle) {
          return NextResponse.json(
            {
              error: `Please choose a cutting option for ${product.name}.`,
              code: "CUT_REQUIRED",
            },
            { status: 400 }
          );
        }
        const { netGrams: fallbackNet, yieldPercent: fallbackYield } = estimateNetYield(
          cutStyle || "Curry Cut",
          weightGrams
        );
        const yieldPercent =
          typeof product.cleanedYieldPct === "number" && product.cleanedYieldPct > 0
            ? product.cleanedYieldPct
            : fallbackYield;
        const netGrams =
          typeof product.cleanedYieldPct === "number" && product.cleanedYieldPct > 0
            ? Math.round((weightGrams * yieldPercent) / 100)
            : fallbackNet;
        // Never trust frontend prices: recompute dynamically server-side for Morning/Evening/Tomorrow
        const { unitPrice, appliedBucket } = resolveProductUnitPrice(
          product,
          chosenSlot,
          isTomorrowOrder
        );
        const prior30d = getPrior30dLowestPrice(
          state.productPriceHistory,
          product.id,
          appliedBucket
        );
        const lineTotal =
          appliedBucket === "base"
            ? computePackLineTotal(product, weightGrams, unitPrice)
            : Math.round((unitPrice * weightGrams) / 1000);
        subtotal += lineTotal;
        verifiedItems.push({
          productId: product.id,
          name: product.name,
          waterType: product.waterType,
          itemCategory: product.itemCategory || "fish",
          cutStyle,
          cleaningNote:
            typeof entry.cleaningNote === "string" && entry.cleaningNote.trim()
              ? entry.cleaningNote.trim()
              : undefined,
          weightGrams,
          estimatedNetGrams: netGrams,
          netYieldPercent: yieldPercent,
          ratePerKg: unitPrice,
          lineTotal,
          appliedPriceBucket: appliedBucket,
          appliedPricePerKg: unitPrice,
          prior30dLowestPrice: prior30d,
        });
      }

      if (isWalkIn) {
        const auth = await requireOwnerForShop(state, shop.id);
        if (!auth.ok) return auth.response;
      } else {
        // CRITICAL RACE-CONDITION CHECKOUT GUARD (IST)
        // Allow tomorrow pre-orders while closed when shop.allowPreorderWhenClosed !== false
        const avail = computeShopAvailability(shop, new Date());
        const canPreorderClosed = isTomorrowOrder && shop.allowTomorrowPreorder !== false && shop.allowPreorderWhenClosed !== false;
        if (!avail.isOpen && !canPreorderClosed) {
          return NextResponse.json(
            {
              error: `Sorry, ${shop.name} just closed or paused new orders. Please try again at ${avail.nextOpenLabel} or choose another open FissoFish shop.`,
              code: "SHOP_CLOSED",
              nextOpenLabel: avail.nextOpenLabel,
            },
            { status: 409 }
          );
        }
      }
      if (!isWalkIn && shop.rushModeUntil) {
        const untilMs = new Date(shop.rushModeUntil).getTime();
        if (Number.isFinite(untilMs) && untilMs > Date.now()) {
          const minsLeft = Math.max(1, Math.ceil((untilMs - Date.now()) / 60000));
          return NextResponse.json(
            {
              error: `${shop.name} is temporarily in Rush Mode to finish morning cutting orders. Back in ~${minsLeft} mins — try Pre-Ordering Tomorrow's Morning Catch or another nearby shop.`,
            },
            { status: 400 }
          );
        }
      }

      const upsellIds = Array.isArray(body.upsellAddonIds)
        ? body.upsellAddonIds.map(String)
        : [];
      const upsellAddons: Array<{ id: string; name: string; price: number }> = [];
      let upsellTotal = 0;
      for (const uid of upsellIds) {
        const found = CART_UPSELL_ADDONS.find((u) => u.id === uid);
        if (found) {
          upsellAddons.push({ id: found.id, name: found.name, price: found.price });
          upsellTotal += found.price;
        }
      }

      const orderType: MarketplaceOrder["orderType"] = isWalkIn
        ? "Walk-In"
        : body.orderType === "Pickup"
        ? "Pickup"
        : "Delivery";

      if (orderType === "Delivery" && shop.deliveryEnabled === false) {
        return NextResponse.json(
          { error: `${shop.name} offers Self Pickup only.` },
          { status: 400 }
        );
      }

      const userLat = typeof body.userLat === "number" ? body.userLat : shop.lat;
      const userLng = typeof body.userLng === "number" ? body.userLng : shop.lng;
      let etaCalc =
        orderType !== "Delivery"
          ? {
              distanceKm: 0,
              etaMins: 0,
              deliveryFee: 0,
              outOfZone: false,
              freeDeliveryApplied: true,
              pickupOnly: shop.deliveryEnabled === false,
            }
          : calculateEtaAndFee(shop, userLat, userLng, subtotal);

      if (orderType === "Delivery") {
        const road = await getRoadDistanceWithFallback(shop.lat, shop.lng, userLat, userLng);
        if (road.source === "google_distance_matrix") {
          const outOfZone = road.distanceKm > (shop.maxDeliveryRadiusKm || 12);
          const freeDeliveryApplied =
            (shop.freeDeliveryMinBill || 0) > 0 && subtotal >= shop.freeDeliveryMinBill;
          const deliveryFee = freeDeliveryApplied
            ? 0
            : Math.round(shop.deliveryBaseFee + Math.max(0, road.distanceKm - 1) * shop.deliveryPerKmFee);
          etaCalc = {
            distanceKm: road.distanceKm,
            etaMins: road.etaMins,
            deliveryFee,
            outOfZone,
            freeDeliveryApplied,
            pickupOnly: false,
          };
        }
      }

      if (orderType === "Delivery" && etaCalc.outOfZone) {
        return NextResponse.json(
          {
            error: `Address is ${etaCalc.distanceKm} km away — outside ${shop.name}'s ${shop.maxDeliveryRadiusKm} km delivery zone.`,
          },
          { status: 400 }
        );
      }

      let discountAmount = 0;
      let deliveryFee = etaCalc.deliveryFee;
      let appliedOfferCode: string | undefined;

      if (typeof body.couponCode === "string" && body.couponCode.trim()) {
        const code = body.couponCode.trim().toUpperCase();
        const nowMs = Date.now();
        const offer = state.offers.find(
          (o) =>
            o.active &&
            (!o.shopId || o.shopId === shop.id) &&
            o.couponCode.toUpperCase() === code &&
            subtotal >= o.minBillAmount &&
            (!o.validUntil || new Date(o.validUntil).getTime() > nowMs)
        );
        if (offer) {
          appliedOfferCode = offer.couponCode;
          if (offer.discountType === "percent") {
            const pct = Math.min(100, Math.max(0, Number(offer.discountValue || 0)));
            const calc = Math.round((subtotal * pct) / 100);
            discountAmount = offer.maxDiscount ? Math.min(offer.maxDiscount, calc) : calc;
          } else if (offer.discountType === "flat") {
            discountAmount = Math.min(subtotal, Math.max(0, offer.discountValue));
          } else if (offer.discountType === "free_delivery") {
            deliveryFee = 0;
          }
          discountAmount = Math.max(0, Math.min(discountAmount, subtotal));
        }
      }

      // SECURITY FIX: Never trust client-supplied walletUsed or hardcoded referral regex!
      // Validate referrals strictly via DB (no self-referral / duplicate / max limits)
      // and validate reward-point redemption against actual DB balance + rules.
      const loyaltyRules = await getLoyaltyRules();
      const orderPhone10 = extractIndian10Digits(customerPhone || "");
      let referralDiscount = 0;
      if (typeof body.referralCode === "string" && body.referralCode.trim() && orderPhone10) {
        const refClaim = await claimReferralIdempotent({
          referrerCode: body.referralCode.trim(),
          referredPhone: orderPhone10,
        }).catch(() => ({ ok: false as const }));
        if (refClaim.ok && subtotal >= loyaltyRules.referralMinOrderInr) {
          // Reward is credited idempotently to BOTH sides AFTER delivered status (anti-fraud).
          referralDiscount = 0;
        }
      }

      let walletUsed = 0;
      let serverRedeemedPoints = 0;
      const requestedPoints = Math.floor(Math.max(0, Number(body.redeemPoints || 0)));
      if (requestedPoints > 0 && orderPhone10) {
        const custVerified = (customerSession.verifiedPhones || []).some(
          (p) => extractIndian10Digits(p) === orderPhone10
        );
        if (custVerified) {
          const acct = await ensureCustomerLoyaltyAccount(orderPhone10, customerName);
          const check = validatePointsRedemption({
            requestedPoints,
            accountBalance: acct.pointsBalance,
            orderSubtotal: subtotal,
            rules: loyaltyRules,
            isSuspended: acct.isSuspended,
            hasCouponApplied: Boolean(appliedOfferCode),
          });
          if (check.ok && check.pointsToRedeem > 0) {
            walletUsed = check.discountInr;
            serverRedeemedPoints = check.pointsToRedeem;
          }
        }
      }
      const deliveryTip =
        typeof body.deliveryTip === "number" && body.deliveryTip > 0
          ? Math.min(200, Math.round(body.deliveryTip))
          : 0;

      const slotExtraFee = chosenSlot ? Math.round(Number(chosenSlot.extraFee || 0)) : 0;
      const taxable = Math.max(0, subtotal + upsellTotal - discountAmount - walletUsed);
      const gstAmount = 0;
      const grandTotal = Math.max(0, taxable + deliveryFee + slotExtraFee + deliveryTip + gstAmount);

      // Compute Tomorrow Pre-Order Advance Token plan server-side
      const requestedPlan = String(body.paymentPlan || "full") as PaymentPlan;
      const tokenCalc = isTomorrowOrder
        ? computeTomorrowTokenPlan(shop, grandTotal)
        : {
            paymentMode: "cod_allowed" as const,
            tokenAmount: 0,
            balanceAmount: grandTotal,
            allowedPlans: ["cod", "full"] as PaymentPlan[],
          };

      const requestedMethod = String(body.paymentMethod || "UPI_QR");
      const paymentMethod: PaymentMethod =
        requestedMethod === "COD"
          ? "COD"
          : requestedMethod === "RAZORPAY"
          ? "RAZORPAY"
          : requestedMethod === "PAYMENT_LINK"
          ? "PAYMENT_LINK"
          : "UPI_QR";

      if (isTomorrowOrder && paymentMethod === "COD" && !tokenCalc.allowedPlans.includes("cod")) {
        return NextResponse.json(
          {
            error:
              tokenCalc.paymentMode === "full_prepaid_only"
                ? `${shop.name} requires full prepayment for tomorrow pre-orders.`
                : `This shop requires a ₹${tokenCalc.tokenAmount} booking token to confirm fresh tomorrow-morning stock.`,
            code: "TOKEN_REQUIRED",
            tokenAmount: tokenCalc.tokenAmount,
          },
          { status: 400 }
        );
      }

      const effectivePaymentPlan: PaymentPlan =
        paymentMethod === "COD"
          ? "cod"
          : isTomorrowOrder && requestedPlan === "advance_token" && tokenCalc.allowedPlans.includes("advance_token")
          ? "advance_token"
          : "full";

      const advanceTokenAmount =
        effectivePaymentPlan === "advance_token" ? tokenCalc.tokenAmount : 0;
      const amountDueNow =
        effectivePaymentPlan === "advance_token"
          ? advanceTokenAmount
          : effectivePaymentPlan === "cod"
          ? 0
          : grandTotal;
      const balanceDueAmount =
        effectivePaymentPlan === "advance_token"
          ? Math.max(0, grandTotal - advanceTokenAmount)
          : effectivePaymentPlan === "cod"
          ? grandTotal
          : 0;
      const tokenHoldMinutes = Number(shop.tokenHoldMinutes ?? 20);
      const tokenHoldExpiresAt =
        effectivePaymentPlan === "advance_token"
          ? new Date(Date.now() + tokenHoldMinutes * 60 * 1000).toISOString()
          : null;

      const shopDeliverySettings = state.deliverySettings.find((d) => d.shopId === shop.id);
      const routing = recommendProviderForDistance(
        etaCalc.distanceKm,
        shopDeliverySettings
      );
      if (
        orderType === "Delivery" &&
        paymentMethod === "COD" &&
        routing.requiresPrepaid
      ) {
        return NextResponse.json(
          {
            error: `Orders at ${etaCalc.distanceKm} km are dispatched via 3PL bike parcel (${routing.provider}), which requires prepaid UPI or Razorpay.`,
          },
          { status: 400 }
        );
      }

      if (paymentMethod === "COD") {
        if (!shop.codEnabled) {
          return NextResponse.json(
            { error: "Cash on Delivery is disabled for this shop." },
            { status: 400 }
          );
        }
        if (shop.codMaxLimit && grandTotal > shop.codMaxLimit) {
          return NextResponse.json(
            { error: `COD limit for ${shop.name} is ₹${shop.codMaxLimit}. Please pay via UPI QR.` },
            { status: 400 }
          );
        }
      }

      const utrNumber =
        typeof body.utrNumber === "string" && body.utrNumber.trim()
          ? body.utrNumber.trim().toUpperCase()
          : undefined;
      const claimedPaidAmount =
        typeof body.claimedPaidAmount === "number" && body.claimedPaidAmount > 0
          ? Math.round(body.claimedPaidAmount)
          : undefined;
      const paymentProofUrl =
        typeof body.paymentProofUrl === "string" && body.paymentProofUrl.trim()
          ? body.paymentProofUrl.trim()
          : undefined;

      // Never auto-mark online/UPI payments as PAID without verified confirmation
      const paymentStatus: MarketplaceOrder["paymentStatus"] =
        paymentMethod === "COD"
          ? "COD"
          : utrNumber || paymentProofUrl
          ? "PENDING_VERIFICATION"
          : "UNPAID";

      const paymentStage: PaymentStage =
        paymentMethod === "COD"
          ? "balance_pending"
          : effectivePaymentPlan === "advance_token"
          ? utrNumber || paymentProofUrl
            ? "token_pending_verification"
            : "awaiting_token"
          : "unpaid";

      const expectedAmountPaise = Math.round(
        (effectivePaymentPlan === "advance_token" ? amountDueNow : grandTotal) * 100
      );

      const istDateCompact = dates.todayIso.replace(/-/g, "").slice(2);
      const invoiceNumber = `FF-INV-${istDateCompact}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
      const upiDeepLink = `upi://pay?pa=${encodeURIComponent(shop.upiId)}&pn=${encodeURIComponent(
        shop.upiPayeeName || shop.name
      )}&am=${amountDueNow > 0 ? amountDueNow : grandTotal}&cu=INR&tn=${encodeURIComponent(invoiceNumber)}`;

      const customerHouseNo =
        typeof body.customerHouseNo === "string" ? body.customerHouseNo.trim() : undefined;
      const customerStreet =
        typeof body.customerStreet === "string" ? body.customerStreet.trim() : undefined;
      const customerLandmark =
        typeof body.customerLandmark === "string" ? body.customerLandmark.trim() : undefined;
      const customerArea =
        typeof body.customerArea === "string" ? body.customerArea.trim() : undefined;
      const customerPincode =
        typeof body.customerPincode === "string"
          ? body.customerPincode.replace(/\D/g, "").slice(0, 6)
          : undefined;
      const customerInstructions =
        typeof body.customerInstructions === "string"
          ? body.customerInstructions.trim()
          : undefined;
      const customerAddressLabel =
        body.customerAddressLabel === "Work" || body.customerAddressLabel === "Other"
          ? body.customerAddressLabel
          : "Home";

      if (orderType === "Delivery") {
        if (!customerHouseNo || !customerStreet || !customerLandmark || !customerArea) {
          return NextResponse.json(
            {
              error:
                "Please enter complete delivery address: House/Flat No., Street, Landmark, Area, and Pincode.",
            },
            { status: 400 }
          );
        }
        if (!customerPincode || !/^\d{6}$/.test(customerPincode)) {
          return NextResponse.json(
            { error: "Please enter a valid 6-digit delivery Pincode." },
            { status: 400 }
          );
        }
      }

      const fallbackAddress = [
        customerHouseNo,
        customerStreet,
        customerArea,
        customerPincode ? `- ${customerPincode}` : "",
        customerLandmark ? `(Near ${customerLandmark})` : "",
      ]
        .filter(Boolean)
        .join(", ");
      const deliveryAddress =
        orderType === "Walk-In"
          ? "Walk-in Counter Billing"
          : orderType === "Pickup"
          ? `Shop Pickup — ${shop.address}`
          : fallbackAddress || String(body.deliveryAddress || "Chennai").trim();

      const customerMapsUrl =
        typeof body.customerMapsUrl === "string" && body.customerMapsUrl.trim()
          ? body.customerMapsUrl.trim()
          : `https://maps.google.com/?q=${userLat.toFixed(6)},${userLng.toFixed(6)}`;

      const legalCfg = await getLegalComplianceSettings().catch(() => null);
      const escPhoneSnapshot =
        normalizeIndianMobile(legalCfg?.platformEscalationPhone) ||
        DEFAULT_PLATFORM_ESCALATION_PHONE;
      const shopCarePhoneSnapshot =
        normalizeIndianMobile(shop.customerCarePhone) ||
        normalizeIndianMobile(shop.phone) ||
        null;
      const shopCareWhatsappSnapshot =
        normalizeIndianMobile(shop.customerCareWhatsapp) ||
        shopCarePhoneSnapshot ||
        normalizeIndianMobile(shop.whatsapp) ||
        null;

      const orderId = crypto.randomUUID();
      const order: MarketplaceOrder = {
        id: orderId,
        invoiceNumber,
        shopCarePhoneSnapshot,
        shopCareWhatsappSnapshot,
        platformEscalationPhoneSnapshot: escPhoneSnapshot,
        billToken: signBillAccessToken(orderId, invoiceNumber),
        orderType,
        shopId: shop.id,
        shopName: shop.name,
        customerAccountKey: customerSession.accountKey || undefined,
        customerName,
        customerPhone,
        customerAltWhatsapp,
        deliveryAddress,
        customerHouseNo,
        customerStreet,
        customerLandmark,
        customerArea,
        customerPincode,
        customerInstructions,
        customerAddressLabel,
        customerLat: userLat,
        customerLng: userLng,
        customerMapsUrl,
        distanceKm: etaCalc.distanceKm,
        detectedEtaMins: etaCalc.etaMins,
        deliverySlot: String(
          body.deliverySlot || (isWalkIn ? "Counter Pickup" : "Express Delivery")
        ) + (typeof body.preOrderDate === "string" && body.preOrderDate.trim() ? ` (${body.preOrderDate.trim()})` : ""),
        items: verifiedItems,
        upsellAddons: upsellAddons.length > 0 ? upsellAddons : undefined,
        subtotal,
        discountAmount,
        referralDiscount: referralDiscount > 0 ? referralDiscount : undefined,
        appliedOfferCode,
        walletUsed: walletUsed > 0 ? walletUsed : undefined,
        deliveryFee,
        deliveryTip: deliveryTip > 0 ? deliveryTip : undefined,
        gstAmount,
        grandTotal,
        paymentMethod,
        paymentStatus,
        paymentLinkUrl: upiDeepLink,
        expectedAmountPaise,
        paidAmountPaise: 0,
        utrNumber,
        claimedPaidAmount,
        amountPaid: 0,
        paymentProofUrl,
        orderStatus: isWalkIn ? "Delivered" : "Order Received",
        isWalkIn,
        createdAt: new Date().toISOString(),
        fulfillmentType: requestedFulfillment,
        orderTiming: isTomorrowOrder ? "scheduled_tomorrow" : chosenSlot ? "scheduled_today" : "asap",
        scheduledDate: requestedDate,
        slotId: chosenSlot?.id,
        slotLabel: chosenSlot?.label,
        slotPeriodBucket: chosenSlot?.periodBucket,
        slotStartTime: chosenSlot?.startTime,
        slotEndTime: chosenSlot?.endTime,
        slotExtraFee,
        isPreorder: isTomorrowOrder,
        paymentPlan: effectivePaymentPlan,
        paymentStage,
        amountDueNow,
        advanceTokenAmount,
        advancePaidAmount: 0,
        balanceDueAmount,
        tokenPaymentMethod:
          paymentMethod === "RAZORPAY"
            ? "razorpay"
            : paymentMethod === "COD"
            ? "cod"
            : "upi_qr",
        tokenHoldExpiresAt,
        cancellationPolicySnapshot: isTomorrowOrder
          ? {
              cancelCutoffTimeIst: shop.tomorrowCancelCutoffTime || "05:30",
              tokenRefundOnShopCancel: true,
              slotDateIso: requestedDate,
            }
          : undefined,
      };

      let createdSubscription: CatchSubscription | null = null;
      let createdSubscriptionId: string | undefined;
      if (
        (body.subscriptionFrequency === "weekly_sunday" ||
          body.subscriptionFrequency === "twice_weekly") &&
        verifiedItems.length > 0
      ) {
        const sub: CatchSubscription = {
          id: crypto.randomUUID(),
          shopId: shop.id,
          customerName,
          customerPhone,
          productId: verifiedItems[0].productId,
          productName: verifiedItems[0].name,
          cutStyle: verifiedItems[0].cutStyle,
          weightGrams: verifiedItems[0].weightGrams,
          frequency:
            body.subscriptionFrequency === "twice_weekly"
              ? "Twice a Week"
              : "Every Sunday",
          discountPercent: 5,
          status: "ACTIVE",
          nextDeliveryDate: new Date(Date.now() + 3 * 24 * 3600 * 1000)
            .toISOString()
            .slice(0, 10),
          createdAt: new Date().toISOString(),
        };
        createdSubscription = sub;
        createdSubscriptionId = sub.id;
      }

      const orderEvent = makePaymentEvent({
        orderId: order.id,
        shopId: shop.id,
        invoiceNumber: order.invoiceNumber,
        eventType: "order_created",
        paymentMethod,
        status: paymentStatus,
        expectedAmountPaise,
        receivedAmountPaise: 0,
        mismatchFlag: false,
        actor: customerName,
        notes: `${orderType} bill ₹${grandTotal} initialized (${paymentMethod}).`,
      });

      const itemFingerprint = verifiedItems
        .map((it) => `${it.productId}:${it.weightGrams}:${it.cutStyle}`)
        .sort()
        .join("|");
      const nowMs = Date.now();
      let stockError: { error: string; code: string; availableGrams?: number } | null = null;
      let duplicateOrder: MarketplaceOrder | null = null;

      const savedAfterCreate = await mutateMarketplace((latest) => {
        stockError = null;
        duplicateOrder = null;

        // 1. Prevent accidental double-tap duplicate orders within 20 seconds
        const dup = latest.orders.find((o) => {
          if (o.shopId !== shop.id || o.customerPhone !== customerPhone) return false;
          if (Math.abs(Number(o.grandTotal || 0) - grandTotal) > 0.01) return false;
          const ageMs = nowMs - new Date(o.createdAt).getTime();
          if (!Number.isFinite(ageMs) || ageMs > 20_000) return false;
          const fp = (o.items || [])
            .map((it) => `${it.productId}:${it.weightGrams}:${it.cutStyle}`)
            .sort()
            .join("|");
          return fp === itemFingerprint;
        });
        if (dup) {
          duplicateOrder = dup;
          return latest;
        }

        // 2. Atomic oversell check against latest DB stock before committing order
        for (const [pid, needGrams] of requestedGramsByProduct.entries()) {
          const liveProd = latest.products.find((p) => p.id === pid && p.shopId === shop.id);
          const avail = Number(liveProd?.stockGrams ?? 0);
          if (!liveProd || !liveProd.inStock || avail <= 0) {
            stockError = {
              error: `${liveProd?.name || "Selected item"} just sold out.`,
              code: "OUT_OF_STOCK",
              availableGrams: 0,
            };
            return latest;
          }
          if (needGrams > avail) {
            const remainLabel =
              avail >= 1000
                ? `${(avail / 1000).toFixed(2).replace(/\.00$/, "")} kg`
                : `${avail} g`;
            stockError = {
              error: `Only ${remainLabel} of ${liveProd.name} remains in stock. Please adjust weight.`,
              code: "INSUFFICIENT_STOCK",
              availableGrams: avail,
            };
            return latest;
          }
        }

        // 3. Atomically decrement stock and flip inStock to false when depleted
        const updatedProducts = latest.products.map((p) => {
          const need = requestedGramsByProduct.get(p.id);
          if (!need || p.shopId !== shop.id) return p;
          const nextStock = Math.max(0, Math.round(Number(p.stockGrams ?? 0) - need));
          return {
            ...p,
            stockGrams: nextStock,
            inStock: nextStock > 0,
          };
        });

        // Never truncate real customer orders (keep full history)
        return {
          ...latest,
          products: updatedProducts,
          orders: [order, ...latest.orders],
          paymentEvents: [orderEvent, ...latest.paymentEvents].slice(0, 500),
          subscriptions: createdSubscription
            ? [createdSubscription, ...latest.subscriptions]
            : latest.subscriptions,
        };
      });

      if (stockError) {
        return NextResponse.json(stockError, { status: 409 });
      }

      // Server-side idempotent ad order attribution (never client-spoofable)
      if (typeof body.attributedAdId === "string" && /^[a-zA-Z0-9_-]{3,80}$/.test(body.attributedAdId.trim())) {
        const adIdAttr = body.attributedAdId.trim();
        void recordAdMetric(adIdAttr, "order_attributed", {
          eventKey: computeAdEventKey({
            adId: adIdAttr,
            metric: "order_attributed",
            actorId: order.id,
          }),
          shopId: shop.id,
          orderId: order.id,
          revenueInr: grandTotal,
        }).catch(() => {});
      }

      const finalOrder = duplicateOrder || order;
      const isDuplicate = Boolean(duplicateOrder);

      if (!isDuplicate) {
        try {
          await syncNeonOrderAndCustomer(finalOrder);
        } catch {
          // Non-blocking customer index sync
        }

        if (serverRedeemedPoints > 0 && orderPhone10) {
          await redeemOrderPointsIdempotent({
            customerPhone: orderPhone10,
            orderId: finalOrder.id,
            points: serverRedeemedPoints,
            discountInr: walletUsed,
            shopId: finalOrder.shopId,
          }).catch(() => {});
        }
      }

      const nextSessionPreview = {
        ...customerSession,
        orderIds: [finalOrder.id, ...customerSession.orderIds],
        subscriptionIds:
          !isDuplicate && createdSubscriptionId
            ? [createdSubscriptionId, ...customerSession.subscriptionIds]
            : customerSession.subscriptionIds,
      };
      const res = NextResponse.json({
        order: finalOrder,
        ...(isDuplicate ? { duplicate: true } : {}),
        subscriptions: filterSubscriptionsForCustomer(savedAfterCreate.subscriptions, nextSessionPreview),
      });
      // SECURITY: Never bind unverified checkout phone into session.verifiedPhones!
      // The buyer keeps access to this order via orderId in their signed cookie.
      attachCustomerSessionCookie(res, customerSession, {
        orderId: finalOrder.id,
        subscriptionId: isDuplicate ? undefined : createdSubscriptionId,
      });
      return res;
    }

    if (body.action === "submit_payment_proof") {
      const orderId = String(body.orderId || "");
      const utr = String(body.utrNumber || "")
        .trim()
        .toUpperCase();
      if (utr.length < 8) {
        return NextResponse.json(
          { error: "Please enter a valid 12-digit UTR / Transaction Reference ID." },
          { status: 400 }
        );
      }

      const claimedAmount = Math.max(1, Math.round(Number(body.claimedPaidAmount || 0)));
      const proofUrl =
        typeof body.paymentProofUrl === "string" && body.paymentProofUrl.trim()
          ? body.paymentProofUrl.trim()
          : undefined;

      const existing = state.orders.find((o) => o.id === orderId);
      if (!existing) {
        return NextResponse.json({ error: "Order not found." }, { status: 404 });
      }
      const ownerForProof = await getAuthenticatedOwner(state);
      const isProofOwner = Boolean(ownerForProof && ownerForProof.shopId === existing.shopId);
      const isProofCustomer = doesOrderBelongToCustomer(existing, customerSession);
      if (!isProofOwner && !isProofCustomer) {
        return NextResponse.json(
          { error: "Forbidden: you do not have permission to submit payment proof for this order." },
          { status: 403 }
        );
      }
      if (existing.paymentStatus === "PAID") {
        return NextResponse.json({ error: "Order is already verified & paid." }, { status: 400 });
      }

      const updatedOrder: MarketplaceOrder = {
        ...existing,
        paymentMethod: "UPI_QR",
        paymentStatus: "PENDING_VERIFICATION",
        utrNumber: utr,
        claimedPaidAmount: claimedAmount,
        paymentProofUrl: proofUrl || existing.paymentProofUrl,
        rejectionReason: undefined,
      };

      const expectedPaise = existing.expectedAmountPaise || Math.round(existing.grandTotal * 100);
      const claimedPaise = claimedAmount * 100;
      const proofEvent = makePaymentEvent({
        orderId: existing.id,
        shopId: existing.shopId,
        invoiceNumber: existing.invoiceNumber,
        eventType: "manual_upi_submitted",
        paymentMethod: "UPI_QR",
        status: "PENDING_VERIFICATION",
        expectedAmountPaise: expectedPaise,
        receivedAmountPaise: claimedPaise,
        mismatchFlag: claimedAmount !== existing.grandTotal,
        providerRef: utr,
        actor: existing.customerName,
        notes: `Customer submitted UTR ${utr} (claimed ₹${claimedAmount} vs ₹${existing.grandTotal}).`,
      });

      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        orders: latest.orders.map((o) =>
          o.id === orderId && o.paymentStatus !== "PAID" ? updatedOrder : o
        ),
        paymentEvents: [proofEvent, ...latest.paymentEvents],
      }));

      return NextResponse.json({
        order: saved.orders.find((o) => o.id === orderId) || updatedOrder,
      });
    }

    if (body.action === "verify_payment") {
      const orderId = String(body.orderId || "");
      const decision = body.decision === "reject" ? "reject" : "confirm";
      const existing = state.orders.find((o) => o.id === orderId);
      if (!existing) {
        return NextResponse.json({ error: "Order not found." }, { status: 404 });
      }

      const auth = await requireOwnerForShop(state, existing.shopId);
      if (!auth.ok) return auth.response;
      if (existing.paymentStatus === "PAID" && decision === "confirm") {
        return NextResponse.json({
          order: existing,
          duplicate: true,
          orders: state.orders.filter((o) => o.shopId === auth.owner.shopId),
          paymentEvents: state.paymentEvents.filter((e) => e.shopId === auth.owner.shopId),
        });
      }

      const verifiedBy = auth.owner.name;
      const verifiedAt = new Date().toISOString();

      const expectedPaise = existing.expectedAmountPaise || Math.round(existing.grandTotal * 100);
      let updatedOrder: MarketplaceOrder;
      let verifyEvent;

      if (decision === "confirm") {
        const received = Math.max(
          0,
          Math.round(
            Number(body.amountPaid ?? existing.claimedPaidAmount ?? existing.grandTotal)
          )
        );
        const receivedPaise = received * 100;
        const partial = receivedPaise < expectedPaise;
        updatedOrder = {
          ...existing,
          paymentStatus: partial ? "PARTIAL" : "PAID",
          amountPaid: received,
          paidAmountPaise: receivedPaise,
          verifiedBy,
          verifiedAt,
          rejectionReason: partial
            ? `Partial payment ₹${received} verified against ₹${existing.grandTotal}`
            : undefined,
        };
        verifyEvent = makePaymentEvent({
          orderId: existing.id,
          shopId: existing.shopId,
          invoiceNumber: existing.invoiceNumber,
          eventType: partial ? "amount_mismatch" : "manual_upi_verified",
          paymentMethod: existing.paymentMethod,
          status: updatedOrder.paymentStatus,
          expectedAmountPaise: expectedPaise,
          receivedAmountPaise: receivedPaise,
          mismatchFlag: receivedPaise !== expectedPaise,
          providerRef: existing.utrNumber || existing.razorpayPaymentId,
          actor: verifiedBy,
          notes: `Owner confirmed ₹${received} received.`,
        });
      } else {
        const reason = String(body.reason || "UTR / Amount mismatch").trim();
        updatedOrder = {
          ...existing,
          paymentStatus: "FAILED",
          rejectionReason: reason,
          verifiedBy,
          verifiedAt,
        };
        verifyEvent = makePaymentEvent({
          orderId: existing.id,
          shopId: existing.shopId,
          invoiceNumber: existing.invoiceNumber,
          eventType: "manual_upi_rejected",
          paymentMethod: existing.paymentMethod,
          status: "FAILED",
          expectedAmountPaise: expectedPaise,
          receivedAmountPaise: 0,
          mismatchFlag: true,
          providerRef: existing.utrNumber || existing.razorpayPaymentId,
          actor: verifiedBy,
          notes: reason,
        });
      }

      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        orders: latest.orders.map((o) => (o.id === orderId ? updatedOrder : o)),
        paymentEvents: [verifyEvent, ...latest.paymentEvents],
      }));
      return NextResponse.json({
        order: saved.orders.find((o) => o.id === orderId) || updatedOrder,
        orders: saved.orders.filter((o) => o.shopId === auth.owner.shopId),
        paymentEvents: saved.paymentEvents.filter((e) => e.shopId === auth.owner.shopId),
      });
    }

    if (body.action === "save_customer_prefs") {
      const res = NextResponse.json({ ok: true });
      attachCustomerSessionCookie(res, customerSession, {
        lang: body.lang === "ta" ? "ta" : body.lang === "en" ? "en" : undefined,
        locationPrompted:
          typeof body.locationPrompted === "boolean" ? body.locationPrompted : undefined,
        areaLabel: typeof body.areaLabel === "string" ? body.areaLabel.trim() : undefined,
        lat: typeof body.lat === "number" ? body.lat : undefined,
        lng: typeof body.lng === "number" ? body.lng : undefined,
        pincode:
          typeof body.pincode === "string"
            ? body.pincode.replace(/\D/g, "").slice(0, 6)
            : undefined,
      });
      return res;
    }

    if (body.action === "save_address") {
      const digits = extractIndian10Digits(String(body.customerPhone || ""));
      const customerPhone = digits ? formatIndianPhone(digits) : "";
      const houseNo = String(body.houseNo || "").trim();
      const street = String(body.street || "").trim();
      const landmark = String(body.landmark || "").trim();
      const area = typeof body.area === "string" ? body.area.trim() : "";
      const pincode =
        typeof body.pincode === "string"
          ? body.pincode.replace(/\D/g, "").slice(0, 6)
          : "";
      if (!houseNo || !street || !landmark) {
        return NextResponse.json(
          { error: "House No., Street, and Landmark are required." },
          { status: 400 }
        );
      }
      if (pincode && !/^\d{6}$/.test(pincode)) {
        return NextResponse.json(
          { error: "Pincode must be 6 digits." },
          { status: 400 }
        );
      }
      const parsedAddrLat = Number(body.lat);
      const parsedAddrLng = Number(body.lng);
      if (
        !Number.isFinite(parsedAddrLat) ||
        !Number.isFinite(parsedAddrLng) ||
        parsedAddrLat < -90 ||
        parsedAddrLat > 90 ||
        parsedAddrLng < -180 ||
        parsedAddrLng > 180
      ) {
        return NextResponse.json(
          { error: "Please pin your exact location on the map before saving this address." },
          { status: 400 }
        );
      }
      const lat = parsedAddrLat;
      const lng = parsedAddrLng;
      const label =
        body.label === "Work" || body.label === "Other" ? body.label : "Home";
      const id =
        typeof body.id === "string" && isUuid(body.id) ? body.id : crypto.randomUUID();

      const addr: CustomerSavedAddress = {
        id,
        customerPhone: customerPhone || "Saved Address",
        label,
        houseNo,
        street,
        landmark,
        area: area || undefined,
        pincode: pincode || undefined,
        instructions:
          typeof body.instructions === "string" && body.instructions.trim()
            ? body.instructions.trim()
            : undefined,
        fullAddress: [houseNo, street, area, pincode].filter(Boolean).join(", ") + ` (Near ${landmark})`,
        lat,
        lng,
        mapsUrl:
          typeof body.mapsUrl === "string" && body.mapsUrl.trim()
            ? body.mapsUrl.trim()
            : `https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}`,
        isDefault: Boolean(body.isDefault),
        createdAt: new Date().toISOString(),
      };

      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        addresses: [addr, ...latest.addresses.filter((a) => a.id !== addr.id)].slice(0, 250),
      }));
      try {
        await syncNeonAddress(addr);
      } catch {
        // Non-blocking indexed address write
      }
      const nextSessionPreview = {
        ...customerSession,
        addressIds: [addr.id, ...customerSession.addressIds],
      };
      const scopedRes = NextResponse.json({
        address: addr,
        addresses: filterAddressesForCustomer(saved.addresses, nextSessionPreview),
      });
      // SECURITY: Do NOT bind unverified address phone into session.verifiedPhones!
      attachCustomerSessionCookie(scopedRes, customerSession, {
        addressId: addr.id,
      });
      return scopedRes;
    }

    if (body.action === "delete_address" && typeof body.addressId === "string") {
      const target = state.addresses.find((a) => a.id === body.addressId);
      const canDelete =
        target &&
        (customerSession.addressIds.includes(target.id) ||
          (target.customerPhone &&
            customerSession.verifiedPhones.includes(
              extractIndian10Digits(target.customerPhone) || ""
            )));
      const saved = canDelete
        ? await mutateMarketplace((latest) => ({
            ...latest,
            addresses: latest.addresses.filter((a) => a.id !== body.addressId),
          }))
        : state;
      if (canDelete) {
        try {
          await deleteNeonAddress(String(body.addressId));
        } catch {
          // Ignore non-blocking delete
        }
      }
      return NextResponse.json({
        addresses: filterAddressesForCustomer(saved.addresses, customerSession),
      });
    }

    if (body.action === "create_review") {
      const shopId = String(body.shopId || "");
      const shop = state.shops.find((s) => s.id === shopId);
      if (!shop) {
        return NextResponse.json({ error: "Shop not found." }, { status: 404 });
      }
      const rating = Math.min(5, Math.max(1, Math.round(Number(body.rating || 5))));
      const product =
        typeof body.productId === "string"
          ? state.products.find((p) => p.id === body.productId)
          : undefined;

      const hasPaidOrderForShop =
        typeof body.invoiceNumber === "string" &&
        state.orders.some(
          (o) =>
            o.shopId === shop.id &&
            o.invoiceNumber.toUpperCase() === body.invoiceNumber?.toString().trim().toUpperCase() &&
            o.paymentStatus === "PAID" &&
            doesOrderBelongToCustomer(o, customerSession)
        );

      const review: MarketplaceReview = {
        id: crypto.randomUUID(),
        shopId: shop.id,
        productId: product?.id,
        productName: product?.name,
        customerName: String(body.customerName || "Customer").trim() || "Customer",
        rating,
        tags: Array.isArray(body.tags) ? body.tags.map(String).slice(0, 4) : ["Super Fresh"],
        comment: String(body.comment || "Fresh catch and clean cut.").trim(),
        verifiedBuyer: hasPaidOrderForShop,
        isSample: false,
        createdAt: "Just now",
      };

      const saved = await mutateMarketplace((latest) => {
        const shopReviews = [review, ...latest.reviews.filter((r) => r.shopId === shop.id)];
        const nextAvg = Number(
          (shopReviews.reduce((s, r) => s + r.rating, 0) / shopReviews.length).toFixed(1)
        );
        return {
          ...latest,
          reviews: [review, ...latest.reviews].slice(0, 200),
          shops: latest.shops.map((s) =>
            s.id === shop.id ? { ...s, rating: nextAvg, reviewCount: shopReviews.length } : s
          ),
        };
      });

      return NextResponse.json({ review, reviews: saved.reviews.filter((r) => r.shopId === shop.id) });
    }

    if (body.action === "submit_split_rating" && typeof body.orderId === "string") {
      const targetOrder = state.orders.find((o) => o.id === body.orderId);
      if (!targetOrder || !doesOrderBelongToCustomer(targetOrder, customerSession)) {
        return NextResponse.json({ error: "Forbidden: order does not belong to your session." }, { status: 403 });
      }
      const clamp = (v: unknown) => Math.min(5, Math.max(1, Math.round(Number(v || 5))));
      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        orders: latest.orders.map((o) =>
          o.id === body.orderId
            ? {
                ...o,
                freshnessRating: clamp(body.freshnessRating),
                cuttingRating: clamp(body.cuttingRating),
                speedRating: clamp(body.speedRating ?? body.deliveryRating),
              }
            : o
        ),
      }));
      return NextResponse.json({ order: saved.orders.find((o) => o.id === body.orderId) || null });
    }

    if (body.action === "create_quality_claim") {
      const orderId = String(body.orderId || "");
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) {
        return NextResponse.json({ error: "Order not found." }, { status: 404 });
      }
      if (!doesOrderBelongToCustomer(order, customerSession)) {
        return NextResponse.json({ error: "Forbidden: you can only report issues on your own orders." }, { status: 403 });
      }
      const claim: FreshnessClaim = {
        id: crypto.randomUUID(),
        orderId: order.id,
        invoiceNumber: order.invoiceNumber,
        shopId: order.shopId,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        issueType:
          body.issueType === "Weight Shortage" ||
          body.issueType === "Spillage / Packing" ||
          body.issueType === "Wrong Cut" ||
          body.issueType === "Late Delivery"
            ? body.issueType
            : "Freshness Concern",
        notes: String(
          body.notes || body.description || "Requested 2-hour freshness guarantee check"
        ).trim(),
        photoUrl: typeof body.photoUrl === "string" && body.photoUrl.trim() ? body.photoUrl.trim() : undefined,
        status: "OPEN",
        creditAmount: 0,
        createdAt: new Date().toISOString(),
      };
      await mutateMarketplace((latest) => ({
        ...latest,
        freshnessClaims: [claim, ...latest.freshnessClaims].slice(0, 200),
      }));
      return NextResponse.json({ claim });
    }

    if (body.action === "create_bulk_inquiry") {
      const shopId = String(body.shopId || state.shops[0]?.id || "");
      const shop = state.shops.find((s) => s.id === shopId) || state.shops[0];
      const digits = extractIndian10Digits(String(body.contactPhone || ""));
      if (!digits || String(body.contactName || "").trim().length < 2) {
        return NextResponse.json(
          { error: "Please enter contact name and valid 10-digit WhatsApp number." },
          { status: 400 }
        );
      }
      const inquiry: BulkInquiry = {
        id: crypto.randomUUID(),
        shopId: shop.id,
        businessName: String(
          body.businessName || body.businessOrEventName || "Event / Hotel Kitchen"
        ).trim(),
        contactName: String(body.contactName || "").trim(),
        contactPhone: formatIndianPhone(digits),
        estimatedKg: Math.max(5, Math.round(Number(body.estimatedKg || 10))),
        fishRequirements: String(
          body.fishRequirements || body.preferredFish || "Vanjaram / Rohu / Prawns"
        ).trim(),
        eventDate: String(body.eventDate || new Date().toISOString().slice(0, 10)),
        status: "NEW",
        createdAt: new Date().toISOString(),
      };
      await mutateMarketplace((latest) => ({
        ...latest,
        bulkInquiries: [inquiry, ...latest.bulkInquiries].slice(0, 200),
      }));
      return NextResponse.json({ inquiry });
    }

    if (body.action === "create_subscription") {
      const shopId = String(body.shopId || state.shops[0]?.id || "");
      const shop = state.shops.find((s) => s.id === shopId);
      const product = state.products.find((p) => p.id === String(body.productId || ""));
      const digits = extractIndian10Digits(String(body.customerPhone || ""));
      if (!shop || !product || !digits) {
        return NextResponse.json(
          { error: "Shop, fish item, and valid 10-digit phone are required for subscription." },
          { status: 400 }
        );
      }
      const sub: CatchSubscription = {
        id: crypto.randomUUID(),
        shopId: shop.id,
        customerName: String(body.customerName || "Fisso Member").trim(),
        customerPhone: formatIndianPhone(digits),
        productId: product.id,
        productName: product.name,
        cutStyle: typeof body.cutStyle === "string" ? body.cutStyle.trim().slice(0, 80) : "",
        weightGrams: Math.max(250, Math.round(Number(body.weightGrams || 1000))),
        frequency: body.frequency === "twice_weekly" ? "Twice a Week" : "Every Sunday",
        discountPercent: 5,
        status: "ACTIVE",
        nextDeliveryDate: new Date(Date.now() + 3 * 24 * 3600 * 1000)
          .toISOString()
          .slice(0, 10),
        createdAt: new Date().toISOString(),
      };
      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        subscriptions: [sub, ...latest.subscriptions].slice(0, 200),
      }));
      const res = NextResponse.json({
        subscription: sub,
        subscriptions: [
          sub,
          ...filterSubscriptionsForCustomer(
            saved.subscriptions.filter((x) => x.id !== sub.id),
            customerSession
          ),
        ],
      });
      // SECURITY: Do NOT bind unverified subscription phone into session.verifiedPhones!
      attachCustomerSessionCookie(res, customerSession, {
        subscriptionId: sub.id,
      });
      return res;
    }

    if (body.action === "request_stock_alert") {
      const digits = extractIndian10Digits(String(body.customerPhone || ""));
      if (!digits) {
        return NextResponse.json(
          { error: "Enter a valid 10-digit WhatsApp number." },
          { status: 400 }
        );
      }
      const alertReq: StockAlertRequest = {
        id: crypto.randomUUID(),
        shopId: String(body.shopId || ""),
        productId: String(body.productId || ""),
        productName: String(body.productName || "Fresh Catch"),
        customerPhone: formatIndianPhone(digits),
        createdAt: new Date().toISOString(),
      };
      await mutateMarketplace((latest) => ({
        ...latest,
        stockAlerts: [alertReq, ...latest.stockAlerts].slice(0, 200),
      }));
      return NextResponse.json({ alert: alertReq });
    }

    return NextResponse.json({ error: "Unknown marketplace action." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const state = await readMarketplace();

    if (body.action === "update_order_status" && typeof body.orderId === "string") {
      const targetOrder = state.orders.find((o) => o.id === body.orderId);
      if (!targetOrder) {
        return NextResponse.json({ error: "Order not found." }, { status: 404 });
      }
      const auth = await requireOwnerForShop(state, targetOrder.shopId);
      if (!auth.ok) return auth.response;

      const allowed: OrderStatus[] = [
        "Order Received",
        "Cleaning & Cutting",
        "Sealed & Ready",
        "Ready for Pickup",
        "Out for Delivery",
        "Delivered",
        "Picked Up",
        "Cancelled",
        "Rejected",
      ];
      if (!allowed.includes(body.orderStatus as OrderStatus)) {
        return NextResponse.json({ error: "Invalid order status." }, { status: 400 });
      }
      const nextStatus = body.orderStatus as OrderStatus;

      // SECURITY: Enforce valid order state transitions per fulfillment type (blocks backward jumps & skips)
      const isPickupOrder = targetOrder.orderType === "Pickup" || targetOrder.fulfillmentType === "pickup";
      const validNext: Record<string, OrderStatus[]> = {
        "Order Received": ["Order Received", "Cleaning & Cutting", "Cancelled", "Rejected"],
        "Cleaning & Cutting": isPickupOrder
          ? ["Cleaning & Cutting", "Sealed & Ready", "Ready for Pickup", "Cancelled"]
          : ["Cleaning & Cutting", "Sealed & Ready", "Cancelled"],
        "Sealed & Ready": isPickupOrder
          ? ["Sealed & Ready", "Ready for Pickup", "Picked Up", "Cancelled"]
          : ["Sealed & Ready", "Out for Delivery", "Cancelled"],
        "Ready for Pickup": isPickupOrder
          ? ["Ready for Pickup", "Picked Up", "Cancelled"]
          : ["Ready for Pickup", "Out for Delivery", "Cancelled"],
        "Out for Delivery": isPickupOrder
          ? ["Out for Delivery", "Picked Up", "Delivered"]
          : ["Out for Delivery", "Delivered"],
        Delivered: ["Delivered"],
        "Picked Up": ["Picked Up"],
        Cancelled: ["Cancelled"],
        Rejected: ["Rejected"],
      };
      if (!(validNext[targetOrder.orderStatus] || []).includes(nextStatus)) {
        return NextResponse.json(
          {
            error: `Invalid status transition: "${targetOrder.orderStatus}" → "${nextStatus}" is not allowed for ${targetOrder.orderType} orders.`,
            code: "INVALID_STATUS_TRANSITION",
          },
          { status: 409 }
        );
      }

      // SECURITY: Prevent completing ANY Delivery order without handover proof (blocks "Picked Up" bypass too!)
      if (
        (nextStatus === "Delivered" || nextStatus === "Picked Up") &&
        targetOrder.orderType === "Delivery" &&
        !targetOrder.isWalkIn
      ) {
        if (nextStatus === "Picked Up") {
          return NextResponse.json(
            {
              error: 'Use "Delivered" (with handover proof) to complete Home Delivery orders.',
              code: "WRONG_COMPLETION_STATUS",
            },
            { status: 400 }
          );
        }
        const activeBooking = state.deliveryBookings.find(
          (b) => b.orderId === targetOrder.id && b.bookingStatus !== "CANCELLED"
        );
        const suppliedOtp = String(body.handoverOtp || body.dropOtp || "").trim();
        const otpMatches =
          suppliedOtp.length === 4 &&
          (suppliedOtp === activeBooking?.dropOtp || suppliedOtp === activeBooking?.pickupOtp);
        const suppliedPhoto =
          typeof body.sealedParcelPhotoUrl === "string" ? body.sealedParcelPhotoUrl.trim() : "";
        const hasPhotoProof = Boolean(
          targetOrder.sealedParcelPhotoUrl || activeBooking?.sealedParcelPhotoUrl || suppliedPhoto
        );
        const hasChecklistProof = Boolean(
          targetOrder.parcelChecklist?.doubleSealedPouch &&
            targetOrder.parcelChecklist?.iceGelPack &&
            targetOrder.parcelChecklist?.weightStickerAndBill &&
            typeof body.deliveryProofNote === "string" &&
            body.deliveryProofNote.trim().length >= 5
        );

        if (!otpMatches && !hasPhotoProof && !hasChecklistProof) {
          return NextResponse.json(
            {
              error:
                "Delivery proof required: verify the 4-digit handover OTP or upload a sealed parcel photo before marking Delivered.",
              code: "DELIVERY_PROOF_REQUIRED",
            },
            { status: 400 }
          );
        }
      }

      let nextEvents = state.deliveryEvents;
      let autoBookedBooking: DeliveryBooking | undefined;

      if (targetOrder && targetOrder.orderType === "Delivery") {
        const shop = state.shops.find((s) => s.id === targetOrder.shopId);
        const settings = state.deliverySettings.find((d) => d.shopId === targetOrder.shopId);
        const hasBooking = state.deliveryBookings.some(
          (b) => b.orderId === targetOrder.id && b.bookingStatus !== "CANCELLED"
        );
        const shouldAutoBook =
          !hasBooking &&
          ((settings?.autoBookTrigger === "ON_ACCEPT" && nextStatus === "Cleaning & Cutting") ||
            (settings?.autoBookTrigger === "ON_PACKED" && nextStatus === "Sealed & Ready"));

        if (shouldAutoBook && shop) {
          const routing = recommendProviderForDistance(targetOrder.distanceKm, settings);
          const result = await executeProviderBooking({
            order: targetOrder,
            shop,
            provider: routing.provider,
            settings,
          });
          autoBookedBooking = result.booking;
          nextEvents = [result.event, ...state.deliveryEvents].slice(0, 200);
        }
      }

      const isCancelling =
        (nextStatus === "Cancelled" || nextStatus === "Rejected") &&
        targetOrder.orderStatus !== "Cancelled" &&
        targetOrder.orderStatus !== "Rejected" &&
        targetOrder.orderStatus !== "Delivered" &&
        targetOrder.orderStatus !== "Picked Up";

      let cancellationReason: string | undefined;
      if (isCancelling) {
        // STRICT POLICY: Only Shop Owner or Manager (never customers or desk staff) can cancel/reject,
        // and valid details (>= 8 chars) MUST be provided.
        if (auth.owner.role !== "OWNER" && auth.owner.role !== "MANAGER") {
          return NextResponse.json(
            {
              error: "Only the Shop Owner or Manager can cancel or reject an order.",
              code: "OWNER_ONLY_CANCEL",
            },
            { status: 403 }
          );
        }
        cancellationReason = String(
          body.cancellationReason ?? body.reason ?? ""
        ).trim().slice(0, 300);
        if (cancellationReason.length < 8) {
          return NextResponse.json(
            {
              error:
                "Please enter valid cancellation details (at least 8 characters explaining why the order is being cancelled).",
              code: "CANCEL_REASON_REQUIRED",
            },
            { status: 400 }
          );
        }
      }

      const restoreGramsByProduct = new Map<string, number>();
      if (isCancelling) {
        for (const it of targetOrder.items || []) {
          restoreGramsByProduct.set(
            it.productId,
            (restoreGramsByProduct.get(it.productId) || 0) + Number(it.weightGrams || 0)
          );
        }
      }

      const cancelTimestamp = isCancelling ? new Date().toISOString() : undefined;
      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        orders: latest.orders.map((o) => {
          if (o.id !== body.orderId) return o;
          return {
            ...o,
            orderStatus: nextStatus,
            ...(isCancelling && cancellationReason
              ? {
                  cancellationReason,
                  cancelledByRole: "OWNER" as const,
                  cancelledByName: auth.owner.name,
                  cancelledAt: cancelTimestamp,
                }
              : {}),
          };
        }),
        products: isCancelling
          ? latest.products.map((p) => {
              const addBack = restoreGramsByProduct.get(p.id);
              if (!addBack || p.shopId !== targetOrder.shopId) return p;
              const nextStock = Math.round(Number(p.stockGrams || 0) + addBack);
              return { ...p, stockGrams: nextStock, inStock: nextStock > 0 };
            })
          : latest.products,
        deliveryBookings: autoBookedBooking
          ? [autoBookedBooking, ...latest.deliveryBookings]
          : latest.deliveryBookings,
        deliveryEvents: autoBookedBooking
          ? [...nextEvents.slice(0, 1), ...latest.deliveryEvents]
          : latest.deliveryEvents,
      }));
      const updatedOrd = saved.orders.find((o) => o.id === body.orderId);
      if (updatedOrd) {
        try {
          await syncNeonOrderAndCustomer(updatedOrd);
        } catch (syncErr) {
          console.error("[order-status] neon sync failed", syncErr instanceof Error ? syncErr.message : "unknown");
        }
        // Idempotently award FissoFish Rewards & referral bonus ONLY when Delivered / Picked Up
        if (nextStatus === "Delivered" || nextStatus === "Picked Up") {
          await awardOrderRewardsIdempotent(updatedOrd, saved.orders, saved.shops).catch(() => {});
        } else if (
          updatedOrd.paymentStatus === "REFUNDED" ||
          nextStatus === "Cancelled" ||
          nextStatus === "Rejected"
        ) {
          await reverseOrderRewardsIdempotent({
            orderId: updatedOrd.id,
            customerPhone: updatedOrd.customerPhone,
            reason: cancellationReason || `Order ${nextStatus.toLowerCase()}`,
            refundRatio: 1,
            actorUserId: auth.owner.id,
          }).catch(() => {});
        }
      }
      return NextResponse.json({
        orders: saved.orders.filter((o) => o.shopId === auth.owner.shopId),
        deliveryBookings: saved.deliveryBookings.filter((b) => b.shopId === auth.owner.shopId),
        deliveryEvents: saved.deliveryEvents.filter((e) => e.shopId === auth.owner.shopId),
        autoBookedBooking: autoBookedBooking || null,
      });
    }

    if (body.action === "save_sealed_parcel" && typeof body.orderId === "string") {
      const target = state.orders.find((o) => o.id === body.orderId);
      if (!target) {
        return NextResponse.json({ error: "Order not found." }, { status: 404 });
      }
      const auth = await requireOwnerForShop(state, target.shopId);
      if (!auth.ok) return auth.response;
      const checklist = body.parcelChecklist as Record<string, unknown> | undefined;
      if (
        !checklist ||
        !checklist.doubleSealedPouch ||
        !(checklist.iceGelPack || checklist.iceGelPackAdded) ||
        !(checklist.weightStickerAndBill || checklist.weightStickerAttached)
      ) {
        return NextResponse.json(
          { error: "All 3 Leak-Proof Fish Parcel safety ticks are required." },
          { status: 400 }
        );
      }
      const parcelPhotoUrl =
        typeof body.parcelPhotoUrl === "string" && body.parcelPhotoUrl.trim()
          ? body.parcelPhotoUrl.trim()
          : target.sealedParcelPhotoUrl;

      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        orders: latest.orders.map((o) =>
          o.id === body.orderId
            ? {
                ...o,
                orderStatus:
                  o.orderStatus === "Order Received" || o.orderStatus === "Cleaning & Cutting"
                    ? "Sealed & Ready"
                    : o.orderStatus,
                sealedParcelPhotoUrl: parcelPhotoUrl,
                parcelChecklist: {
                  doubleSealedPouch: true,
                  iceGelPack: true,
                  weightStickerAndBill: true,
                },
              }
            : o
        ),
        deliveryBookings: latest.deliveryBookings.map((b) =>
          b.orderId === body.orderId && parcelPhotoUrl
            ? { ...b, sealedParcelPhotoUrl: parcelPhotoUrl }
            : b
        ),
      }));
      return NextResponse.json({
        orders: saved.orders.filter((o) => o.shopId === auth.owner.shopId),
        deliveryBookings: saved.deliveryBookings.filter((b) => b.shopId === auth.owner.shopId),
      });
    }

    if (body.action === "save_delivery_settings" && typeof body.shopId === "string") {
      const shopId = String(body.shopId);
      const auth = await requireOwnerForShop(state, shopId);
      if (!auth.ok) return auth.response;
      const existing = state.deliverySettings.find((d) => d.shopId === shopId);
      const allowedProviders: DeliveryProvider[] = [
        "OWN_RIDER",
        "RAPIDO_PARCEL",
        "PORTER_2W",
        "SHIPROCKET_QUICK",
      ];
      const waterfall = Array.isArray(body.band2Waterfall || body.preferred3plWaterfall)
        ? ((body.band2Waterfall || body.preferred3plWaterfall) as unknown[])
            .map(String)
            .filter((p): p is DeliveryProvider => allowedProviders.includes(p as DeliveryProvider))
        : existing?.band2Waterfall || ["RAPIDO_PARCEL", "PORTER_2W", "SHIPROCKET_QUICK"];

      const updated: DeliverySettings = {
        shopId,
        band1MaxKm: Math.max(0.5, Number(body.band1MaxKm ?? existing?.band1MaxKm ?? 2)),
        band1Provider: "OWN_RIDER",
        band2MaxKm: Math.max(2, Number(body.band2MaxKm ?? existing?.band2MaxKm ?? 8)),
        band2Waterfall: waterfall.length > 0 ? waterfall : ["RAPIDO_PARCEL", "PORTER_2W"],
        band2FallbackSeconds: Math.max(
          30,
          Math.round(Number(body.band2FallbackSeconds ?? body.fallbackWaitSeconds ?? existing?.band2FallbackSeconds ?? 90))
        ),
        band3MaxKm: Math.max(5, Number(body.band3MaxKm ?? existing?.band3MaxKm ?? 15)),
        band3Mode: body.band3Mode === "PICKUP_ONLY" ? "PICKUP_ONLY" : existing?.band3Mode || "SCHEDULED_BATCH",
        providerMode:
          body.providerMode === "LIVE_API" ? "LIVE_API" : body.providerMode === "MANUAL_SMART" ? "MANUAL_SMART" : existing?.providerMode || "MANUAL_SMART",
        feeMode:
          body.feeMode === "LIVE_QUOTE" || body.feeMode === "FREE_DELIVERY"
            ? body.feeMode
            : body.feeMode === "SHOP_RATE"
            ? "SHOP_RATE"
            : existing?.feeMode || "SHOP_RATE",
        disableCodFor3pl:
          typeof body.disableCodFor3pl === "boolean"
            ? body.disableCodFor3pl
            : existing?.disableCodFor3pl ?? true,
        autoBookTrigger:
          body.autoBookTrigger === "ON_ACCEPT" || body.autoBookTrigger === "ON_PACKED"
            ? body.autoBookTrigger
            : body.autoBookTrigger === "MANUAL"
            ? "MANUAL"
            : existing?.autoBookTrigger || "MANUAL",
        prepaidWalletBalance: Math.max(
          0,
          Math.round(Number(body.prepaidWalletBalance ?? body.walletBalance ?? existing?.prepaidWalletBalance ?? 2500))
        ),
      };

      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        deliverySettings: latest.deliverySettings.some((d) => d.shopId === shopId)
          ? latest.deliverySettings.map((d) => (d.shopId === shopId ? updated : d))
          : [...latest.deliverySettings, updated],
      }));
      return NextResponse.json({
        settings: updated,
        deliverySettings: saved.deliverySettings.filter((d) => d.shopId === auth.owner.shopId),
      });
    }

    if (body.action === "toggle_rush_mode" && typeof body.shopId === "string") {
      const auth = await requireOwnerForShop(state, String(body.shopId));
      if (!auth.ok) return auth.response;
      const pause = Boolean(body.pause);
      const mins = Math.max(10, Math.min(120, Math.round(Number(body.minutes || 30))));
      const rushUntil = pause ? new Date(Date.now() + mins * 60000).toISOString() : undefined;
      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        shops: latest.shops.map((s) =>
          s.id === body.shopId
            ? {
                ...s,
                rushModeUntil: rushUntil,
                hourlySlotCap:
                  typeof body.hourlySlotCap === "number" && body.hourlySlotCap > 0
                    ? Math.round(body.hourlySlotCap)
                    : s.hourlySlotCap,
              }
            : s
        ),
      }));
      return NextResponse.json({ shops: saved.shops });
    }

    if (body.action === "resolve_quality_claim" && typeof body.claimId === "string") {
      const existingClaim = state.freshnessClaims.find((c) => c.id === body.claimId);
      if (!existingClaim) {
        return NextResponse.json({ error: "Claim not found." }, { status: 404 });
      }
      const auth = await requireOwnerForShop(state, existingClaim.shopId);
      if (!auth.ok) return auth.response;
      const nextStatus: FreshnessClaim["status"] =
        body.status === "REPLACED" || body.status === "APPROVED_REPLACEMENT"
          ? "REPLACED"
          : body.status === "WALLET_CREDITED" || body.status === "APPROVED_WALLET"
          ? "WALLET_CREDITED"
          : "CLOSED";
      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        freshnessClaims: latest.freshnessClaims.map((c) =>
          c.id === body.claimId
            ? {
                ...c,
                status: nextStatus,
                creditAmount: nextStatus === "WALLET_CREDITED" ? Math.max(50, Number(body.creditAmount || 100)) : c.creditAmount,
              }
            : c
        ),
      }));
      return NextResponse.json({
        freshnessClaims: saved.freshnessClaims.filter((c) => c.shopId === auth.owner.shopId),
      });
    }

    if (body.action === "quote_bulk_inquiry" && typeof body.inquiryId === "string") {
      const existingInq = state.bulkInquiries.find((q) => q.id === body.inquiryId);
      if (!existingInq) {
        return NextResponse.json({ error: "Inquiry not found." }, { status: 404 });
      }
      const auth = await requireOwnerForShop(state, existingInq.shopId);
      if (!auth.ok) return auth.response;
      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        bulkInquiries: latest.bulkInquiries.map((q) =>
          q.id === body.inquiryId
            ? {
                ...q,
                status: body.status === "CONVERTED" || body.status === "CONFIRMED" ? "CONVERTED" : "QUOTED",
                quotedTotal:
                  typeof body.quotedPrice === "number" && body.quotedPrice > 0
                    ? Math.round(body.quotedPrice)
                    : typeof body.quotedTotal === "number" && body.quotedTotal > 0
                    ? Math.round(body.quotedTotal)
                    : q.quotedTotal,
              }
            : q
        ),
      }));
      return NextResponse.json({
        bulkInquiries: saved.bulkInquiries.filter((q) => q.shopId === auth.owner.shopId),
      });
    }

    if (body.action === "toggle_subscription" && typeof body.subscriptionId === "string") {
      const targetSub = state.subscriptions.find((s) => s.id === body.subscriptionId);
      if (!targetSub) {
        return NextResponse.json({ error: "Subscription not found." }, { status: 404 });
      }
      const [custSess, subOwner] = await Promise.all([
        getCustomerSession(),
        getAuthenticatedOwner(state),
      ]);
      const isSubOwner = Boolean(subOwner && subOwner.shopId === targetSub.shopId);
      const subDigits = extractIndian10Digits(targetSub.customerPhone || "") || "";
      const isSubCustomer =
        custSess.subscriptionIds.includes(targetSub.id) ||
        (subDigits.length === 10 && custSess.verifiedPhones.includes(subDigits));
      if (!isSubOwner && !isSubCustomer) {
        return NextResponse.json(
          { error: "Forbidden: you cannot modify this subscription." },
          { status: 403 }
        );
      }
      const nextStatus: CatchSubscription["status"] =
        body.status === "ACTIVE" ? "ACTIVE" : "PAUSED";
      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        subscriptions: latest.subscriptions.map((s) =>
          s.id === body.subscriptionId ? { ...s, status: nextStatus } : s
        ),
      }));
      return NextResponse.json({
        subscriptions: isSubOwner
          ? saved.subscriptions.filter((s) => s.shopId === subOwner!.shopId)
          : filterSubscriptionsForCustomer(saved.subscriptions, custSess),
      });
    }

    if (body.action === "add_wholesale_batch") {
      const shopId = String(body.shopId || "");
      const auth = await requireOwnerForShop(state, shopId);
      if (!auth.ok) return auth.response;
      const boughtKg = Math.max(1, Number(body.boughtKg ?? body.purchasedKg ?? 10));
      const costPerKg = Math.max(50, Math.round(Number(body.wholesaleCostPerKg || 350)));
      const iceCost = Math.max(0, Math.round(Number(body.icePackagingCost ?? body.iceAndPackagingCost ?? 120)));
      const wastageKg = Math.max(0, Number(body.wastageKg || 0));

      const batch: WholesaleProfitBatch = {
        id: crypto.randomUUID(),
        shopId,
        batchDate: String(body.batchDate || new Date().toISOString().slice(0, 10)),
        fishName: String(body.fishName || "Daily Catch Batch").trim(),
        boughtKg,
        wholesaleCostPerKg: costPerKg,
        icePackagingCost: iceCost,
        wastageKg,
        createdAt: new Date().toISOString(),
      };
      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        wholesaleBatches: [batch, ...latest.wholesaleBatches].slice(0, 200),
      }));
      return NextResponse.json({
        batch,
        wholesaleBatches: saved.wholesaleBatches.filter((b) => b.shopId === auth.owner.shopId),
      });
    }

    if (body.action === "delete_wholesale_batch" && typeof body.batchId === "string") {
      const targetBatch = state.wholesaleBatches.find((b) => b.id === body.batchId);
      if (!targetBatch) {
        return NextResponse.json({ error: "Batch not found." }, { status: 404 });
      }
      const auth = await requireOwnerForShop(state, targetBatch.shopId);
      if (!auth.ok) return auth.response;
      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        wholesaleBatches: latest.wholesaleBatches.filter((b) => b.id !== body.batchId),
      }));
      return NextResponse.json({
        wholesaleBatches: saved.wholesaleBatches.filter((b) => b.shopId === auth.owner.shopId),
      });
    }

    if (body.action === "update_product") {
      const pid = body.productId;
      if (!isUuid(pid)) {
        return NextResponse.json({ error: "Invalid productId UUID." }, { status: 400 });
      }
      const targetProd = state.products.find((p) => p.id === pid);
      if (!targetProd) {
        return NextResponse.json({ error: "Product not found." }, { status: 404 });
      }
      const auth = await requireOwnerForShop(state, targetProd.shopId);
      if (!auth.ok) return auth.response;
      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        products: latest.products.map((p) => {
          if (p.id !== pid) return p;
          const nextKgPrice =
            typeof body.pricePerKg === "number" && body.pricePerKg >= 0
              ? Math.round(body.pricePerKg)
              : p.pricePerKg;
          const rateChanged = nextKgPrice !== p.pricePerKg;
          const nextStockGrams =
            typeof body.stockGrams === "number" && body.stockGrams >= 0
              ? Math.round(body.stockGrams)
              : p.stockGrams;
          return {
            ...p,
            isSample: false,
            pricePerKg: nextKgPrice,
            ...(rateChanged
              ? {
                  price1kg: nextKgPrice,
                  price500g: Math.round(nextKgPrice / 2),
                  price250g: Math.round(nextKgPrice / 4),
                }
              : {}),
            stockGrams: nextStockGrams,
            inStock:
              typeof body.inStock === "boolean"
                ? body.inStock
                : nextStockGrams > 0
                ? p.inStock
                : false,
            caughtToday: typeof body.caughtToday === "boolean" ? body.caughtToday : p.caughtToday,
          };
        }),
      }));
      return NextResponse.json({
        products: saved.products.filter((p) => p.shopId === auth.owner.shopId),
      });
    }

    if (body.action === "add_product") {
      const shopId = String(body.shopId || "");
      const auth = await requireOwnerForShop(state, shopId);
      if (!auth.ok) return auth.response;
      const shop = state.shops.find((s) => s.id === shopId);
      if (!shop) {
        return NextResponse.json({ error: "Invalid shopId." }, { status: 400 });
      }

      const pricePerKg = Math.max(50, Math.round(Number(body.pricePerKg ?? 450)));
      const stockGrams =
        body.stockGrams !== undefined && body.stockGrams !== null && body.stockGrams !== ""
          ? Math.max(0, Math.round(Number(body.stockGrams)))
          : 10000;
      const pricingMode: "per_kg" | "custom_packs" =
        body.pricingMode === "custom_packs" ? "custom_packs" : "per_kg";
      const allow250g = body.allow250g !== false;
      const allow500g = body.allow500g !== false;
      const allow1kg = body.allow1kg !== false;
      const price1kg =
        typeof body.price1kg === "number" && body.price1kg >= 50
          ? Math.round(body.price1kg)
          : pricePerKg;
      const price500g =
        typeof body.price500g === "number" && body.price500g > 0
          ? Math.round(body.price500g)
          : Math.round(price1kg / 2);
      const price250g =
        typeof body.price250g === "number" && body.price250g > 0
          ? Math.round(body.price250g)
          : Math.round(price1kg / 4);
      const displayUnit: "250g" | "500g" | "1kg" =
        body.displayUnit === "250g" || body.displayUnit === "500g" ? body.displayUnit : "1kg";
      const customPacks = sanitizeCustomPacks(body.customPacks);
      const itemCategory: ItemCategory = ALL_ITEM_CATEGORIES.includes(
        body.itemCategory as ItemCategory
      )
        ? (body.itemCategory as ItemCategory)
        : "fish";
      const subType = typeof body.subType === "string" ? body.subType.trim() || null : null;
      const skinOption: "skinless" | "with_skin" | "not_applicable" | undefined =
        body.skinOption === "skinless" ||
        body.skinOption === "with_skin" ||
        body.skinOption === "not_applicable"
          ? body.skinOption
          : undefined;
      const cleanedYieldPct =
        typeof body.cleanedYieldPct === "number" && body.cleanedYieldPct >= 25 && body.cleanedYieldPct <= 100
          ? Math.round(body.cleanedYieldPct)
          : undefined;
      const packFields = {
        itemCategory,
        ...(subType ? { subType } : {}),
        ...(skinOption ? { skinOption } : {}),
        ...(cleanedYieldPct ? { cleanedYieldPct } : {}),
        ...(typeof body.requireCutSelection === "boolean"
          ? { requireCutSelection: body.requireCutSelection }
          : {}),
        pricingMode,
        allow250g,
        allow500g,
        allow1kg,
        price250g,
        price500g,
        price1kg,
        displayUnit,
        customPacks,
      };
      const libId = typeof body.libraryItemId === "string" ? body.libraryItemId.trim() : "";
      const libItem = libId ? state.fishLibrary.find((f) => f.id === libId) : undefined;

      if (libItem) {
        const libCutOptions = Array.isArray(body.cutOptions)
          ? sanitizeCutOptions(body.cutOptions)
          : [...libItem.defaultCutOptions];
        const newProduct: MarketplaceProduct = {
          id: crypto.randomUUID(),
          shopId,
          name: libItem.name,
          tamilName: libItem.tamilName,
          waterType: libItem.waterType,
          categoryTags: [...libItem.categoryTags],
          pricePerKg: price1kg,
          ...packFields,
          stockGrams,
          inStock: stockGrams > 0,
          caughtToday: false,
          isSample: false,
          rating: 0,
          ratingCount: 0,
          description: libItem.description,
          cutOptions: libCutOptions,
          imageUrl: libItem.imageUrl,
          libraryApprovalStatus: libItem.status,
          libraryItemId: libItem.id,
        };
        const saved = await mutateMarketplace((latest) => ({
          ...latest,
          products: [newProduct, ...latest.products],
        }));
        return NextResponse.json({
          product: newProduct,
          products: saved.products.filter((p) => p.shopId === auth.owner.shopId),
          fishLibrary: saved.fishLibrary.filter(
            (f) => f.status === "APPROVED" || f.submittedByShopId === auth.owner.shopId
          ),
        });
      }

      const name = String(body.name || "").trim();
      const tamilName = String(body.tamilName || "").trim();
      if (name.length < 2) {
        return NextResponse.json(
          { error: "Please enter a clear fish name (at least 2 characters)." },
          { status: 400 }
        );
      }

      const waterType = body.waterType === "DAM FISH" ? "DAM FISH" : "SEA FISH";
      const baseTag = waterType === "DAM FISH" ? "Dam Fish" : "Sea Fish";
      const cutOptions = Array.isArray(body.cutOptions)
        ? sanitizeCutOptions(body.cutOptions)
        : [];
      const rawImageUrl = String(body.imageUrl || "/images/seer-fish.webp").trim();
      const imageUrl =
        rawImageUrl.startsWith("/") || rawImageUrl.startsWith("https://")
          ? rawImageUrl
          : "/images/seer-fish.webp";
      const description = String(
        body.description || "Fresh morning catch cleaned and custom-cut to order."
      ).trim();
      const productTags =
        itemCategory === "fish"
          ? [baseTag, ...cutOptions]
          : [ITEM_CATEGORY_META[itemCategory].labelEn, ...cutOptions];

      const customLibEntry: FishLibraryItem = {
        id: `lib-custom-${crypto.randomUUID().slice(0, 8)}`,
        name,
        tamilName: tamilName || name,
        waterType,
        categoryTags: productTags,
        defaultCutOptions: cutOptions,
        suggestedPricePerKg: pricePerKg,
        description,
        imageUrl,
        status: "PENDING",
        submittedByShopId: shop.id,
        submittedByShopName: shop.name,
        createdAt: new Date().toISOString(),
      };

      const newProduct: MarketplaceProduct = {
        id: crypto.randomUUID(),
        shopId,
        name,
        tamilName: tamilName || name,
        waterType,
        categoryTags: productTags,
        pricePerKg: price1kg,
        ...packFields,
        stockGrams,
        inStock: stockGrams > 0,
        caughtToday: false,
        isSample: false,
        rating: 0,
        ratingCount: 0,
        description,
        cutOptions,
        imageUrl,
        libraryApprovalStatus: "PENDING",
        libraryItemId: customLibEntry.id,
      };

      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        products: [newProduct, ...latest.products],
        fishLibrary: [customLibEntry, ...latest.fishLibrary],
      }));
      return NextResponse.json({
        product: newProduct,
        products: saved.products.filter((p) => p.shopId === auth.owner.shopId),
        fishLibrary: saved.fishLibrary.filter(
          (f) => f.status === "APPROVED" || f.submittedByShopId === auth.owner.shopId
        ),
      });
    }

    if (body.action === "edit_product") {
      const pid = body.productId;
      if (!isUuid(pid)) {
        return NextResponse.json({ error: "Invalid productId UUID." }, { status: 400 });
      }
      const targetProd = state.products.find((p) => p.id === pid);
      if (!targetProd) {
        return NextResponse.json({ error: "Item not found." }, { status: 404 });
      }
      const auth = await requireOwnerForShop(state, targetProd.shopId);
      if (!auth.ok) return auth.response;
      const waterType =
        body.waterType === "DAM FISH"
          ? "DAM FISH"
          : body.waterType === "SEA FISH"
          ? "SEA FISH"
          : targetProd.waterType;
      const baseTag = waterType === "DAM FISH" ? "Dam Fish" : "Sea Fish";
      const cutOptions = Array.isArray(body.cutOptions)
        ? sanitizeCutOptions(body.cutOptions)
        : targetProd.cutOptions;

      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        products: latest.products.map((p) => {
          if (p.id !== pid) return p;
            const nextCat: ItemCategory = ALL_ITEM_CATEGORIES.includes(body.itemCategory as ItemCategory)
              ? (body.itemCategory as ItemCategory)
              : p.itemCategory || "fish";
            const nextImg =
              typeof body.imageUrl === "string" &&
              (body.imageUrl.trim().startsWith("/") || body.imageUrl.trim().startsWith("https://"))
                ? body.imageUrl.trim()
                : p.imageUrl;
            const nextPrice1kg =
              typeof body.price1kg === "number" && body.price1kg >= 50
                ? Math.round(body.price1kg)
                : typeof body.pricePerKg === "number" && body.pricePerKg >= 50
                ? Math.round(body.pricePerKg)
                : p.pricePerKg;
            const kgEditedWithoutPacks =
              typeof body.pricePerKg === "number" &&
              body.pricePerKg >= 50 &&
              body.price1kg === undefined;
            return {
            ...p,
            isSample: false,
            name:
              typeof body.name === "string" && body.name.trim() ? body.name.trim() : p.name,
            tamilName:
              typeof body.tamilName === "string" && body.tamilName.trim()
                ? body.tamilName.trim()
                : p.tamilName,
            waterType,
            cutOptions,
            categoryTags:
              nextCat === "fish"
                ? [baseTag, ...cutOptions]
                : [ITEM_CATEGORY_META[nextCat].labelEn, ...cutOptions],
            description:
              typeof body.description === "string" && body.description.trim()
                ? body.description.trim()
                : p.description,
            imageUrl: nextImg,
            pricePerKg: nextPrice1kg,
            ...(kgEditedWithoutPacks
              ? {
                  price1kg: nextPrice1kg,
                  price500g: Math.round(nextPrice1kg / 2),
                  price250g: Math.round(nextPrice1kg / 4),
                }
              : {}),
            ...(body.pricingMode === "per_kg" || body.pricingMode === "custom_packs"
              ? { pricingMode: body.pricingMode }
              : {}),
            ...(typeof body.allow250g === "boolean" ? { allow250g: body.allow250g } : {}),
            ...(typeof body.allow500g === "boolean" ? { allow500g: body.allow500g } : {}),
            ...(typeof body.allow1kg === "boolean" ? { allow1kg: body.allow1kg } : {}),
            ...(typeof body.price250g === "number" && body.price250g > 0
              ? { price250g: Math.round(body.price250g) }
              : {}),
            ...(typeof body.price500g === "number" && body.price500g > 0
              ? { price500g: Math.round(body.price500g) }
              : {}),
            ...(typeof body.price1kg === "number" && body.price1kg >= 50
              ? { price1kg: Math.round(body.price1kg) }
              : {}),
            ...(body.displayUnit === "250g" ||
            body.displayUnit === "500g" ||
            body.displayUnit === "1kg"
              ? { displayUnit: body.displayUnit }
              : {}),
            ...(Array.isArray(body.customPacks)
              ? { customPacks: sanitizeCustomPacks(body.customPacks) }
              : {}),
            ...(ALL_ITEM_CATEGORIES.includes(body.itemCategory as ItemCategory)
              ? { itemCategory: body.itemCategory as ItemCategory }
              : {}),
            ...(body.skinOption === "skinless" ||
            body.skinOption === "with_skin" ||
            body.skinOption === "not_applicable"
              ? { skinOption: body.skinOption }
              : {}),
            ...(typeof body.requireCutSelection === "boolean"
              ? { requireCutSelection: body.requireCutSelection }
              : {}),
            ...(typeof body.cleanedYieldPct === "number" &&
            body.cleanedYieldPct >= 25 &&
            body.cleanedYieldPct <= 100
              ? { cleanedYieldPct: Math.round(body.cleanedYieldPct) }
              : {}),
            stockGrams:
              typeof body.stockGrams === "number" && body.stockGrams >= 0
                ? Math.round(body.stockGrams)
                : p.stockGrams,
            inStock: typeof body.inStock === "boolean" ? body.inStock : p.inStock,
          };
        }),
      }));
      return NextResponse.json({
        products: saved.products.filter((p) => p.shopId === auth.owner.shopId),
      });
    }

    if (body.action === "delete_product") {
      const pid = body.productId;
      if (!isUuid(pid)) {
        return NextResponse.json({ error: "Invalid productId UUID." }, { status: 400 });
      }
      const targetProd = state.products.find((p) => p.id === pid);
      if (!targetProd) {
        return NextResponse.json({ error: "Item not found." }, { status: 404 });
      }
      const auth = await requireOwnerForShop(state, targetProd.shopId);
      if (!auth.ok) return auth.response;
      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        products: latest.products.filter((p) => p.id !== pid),
      }));
      return NextResponse.json({
        products: saved.products.filter((p) => p.shopId === auth.owner.shopId),
      });
    }

    if (body.action === "duplicate_product") {
      const pid = body.productId;
      if (!isUuid(pid)) {
        return NextResponse.json({ error: "Invalid productId UUID." }, { status: 400 });
      }
      const targetProd = state.products.find((p) => p.id === pid);
      if (!targetProd) {
        return NextResponse.json({ error: "Item not found." }, { status: 404 });
      }
      const auth = await requireOwnerForShop(state, targetProd.shopId);
      if (!auth.ok) return auth.response;
      const clone: MarketplaceProduct = {
        ...targetProd,
        id: crypto.randomUUID(),
        name: `${targetProd.name} (Copy)`,
        isSample: false,
      };
      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        products: [clone, ...latest.products],
      }));
      return NextResponse.json({
        product: clone,
        products: saved.products.filter((p) => p.shopId === auth.owner.shopId),
      });
    }

    if (body.action === "bulk_update_prices") {
      const shopId = String(body.shopId || "");
      const auth = await requireOwnerForShop(state, shopId);
      if (!auth.ok) return auth.response;
      const mode = body.mode === "percent" ? "percent" : "flat_delta";
      const amount = Number(body.amount ?? body.deltaPerKg ?? 0);
      if (!Number.isFinite(amount) || amount === 0) {
        return NextResponse.json(
          { error: "Enter a non-zero amount or percentage to update prices." },
          { status: 400 }
        );
      }
      const selectedIds = Array.isArray(body.productIds)
        ? new Set(body.productIds.map(String))
        : null;
      const filterWater =
        body.waterType === "DAM FISH" || body.waterType === "SEA FISH"
          ? body.waterType
          : null;

      let updatedCount = 0;
      const saved = await mutateMarketplace((latest) => {
        updatedCount = 0;
        return {
          ...latest,
          products: latest.products.map((p) => {
            if (p.shopId !== shopId) return p;
            if (selectedIds && selectedIds.size > 0 && !selectedIds.has(p.id)) return p;
            if (filterWater && p.waterType !== filterWater) return p;
            updatedCount += 1;
            const nextPrice = Math.max(
              50,
              mode === "percent"
                ? Math.round(p.pricePerKg * (1 + amount / 100))
                : Math.round(p.pricePerKg + amount)
            );
            return {
              ...p,
              isSample: false,
              pricePerKg: nextPrice,
              price1kg: nextPrice,
              price500g: Math.round(nextPrice / 2),
              price250g: Math.round(nextPrice / 4),
            };
          }),
        };
      });
      return NextResponse.json({
        updatedCount,
        products: saved.products.filter((p) => p.shopId === auth.owner.shopId),
      });
    }

    if (body.action === "create_offer") {
      const shopId = String(body.shopId || "");
      const auth = await requireOwnerForShop(state, shopId);
      if (!auth.ok) return auth.response;
      const offer: MarketplaceOffer = {
        id: crypto.randomUUID(),
        shopId,
        title: String(body.title || "Special Catch Offer").trim(),
        subtitle: String(body.subtitle || "Fresh catch savings").trim(),
        couponCode: String(body.couponCode || "FRESH10").trim().toUpperCase(),
        discountType:
          body.discountType === "flat" || body.discountType === "free_delivery"
            ? body.discountType
            : "percent",
        discountValue: Math.max(0, Math.round(Number(body.discountValue || 10))),
        maxDiscount:
          typeof body.maxDiscount === "number" ? Math.round(body.maxDiscount) : undefined,
        minBillAmount: Math.max(0, Math.round(Number(body.minBillAmount || 0))),
        timeWindow: typeof body.timeWindow === "string" ? body.timeWindow : "All Day",
        active: true,
        // Partners always fund their own offers so FissoFish never absorbs partner promo cost
        fundingSource: "partner_funded",
        campaignType: typeof body.campaignType === "string" ? body.campaignType.slice(0, 40) : undefined,
        categorySlug: typeof body.categorySlug === "string" ? body.categorySlug.slice(0, 40) : undefined,
        validUntil: typeof body.validUntil === "string" ? body.validUntil : undefined,
        termsText: typeof body.termsText === "string" ? body.termsText.slice(0, 240) : undefined,
        firstOrderOnly: Boolean(body.firstOrderOnly),
        stackable: Boolean(body.stackable),
      };
      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        offers: [offer, ...latest.offers],
      }));
      return NextResponse.json({
        offer,
        offers: saved.offers.filter((o) => o.shopId === auth.owner.shopId),
      });
    }

    if (body.action === "toggle_offer" && typeof body.offerId === "string") {
      const targetOffer = state.offers.find((o) => o.id === body.offerId);
      if (!targetOffer) {
        return NextResponse.json({ error: "Offer not found." }, { status: 404 });
      }
      const auth = await requireOwnerForShop(state, targetOffer.shopId);
      if (!auth.ok) return auth.response;
      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        offers: latest.offers.map((o) =>
          o.id === body.offerId ? { ...o, active: !o.active } : o
        ),
      }));
      return NextResponse.json({
        offers: saved.offers.filter((o) => o.shopId === auth.owner.shopId),
      });
    }

    if (body.action === "delete_offer" && typeof body.offerId === "string") {
      const targetOffer = state.offers.find((o) => o.id === body.offerId);
      if (!targetOffer) {
        return NextResponse.json({ error: "Offer not found." }, { status: 404 });
      }
      const auth = await requireOwnerForShop(state, targetOffer.shopId);
      if (!auth.ok) return auth.response;
      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        offers: latest.offers.filter((o) => o.id !== body.offerId),
      }));
      return NextResponse.json({
        offers: saved.offers.filter((o) => o.shopId === auth.owner.shopId),
      });
    }

    if (body.action === "update_shop" && typeof body.shopId === "string") {
      const auth = await requireOwnerForShop(state, String(body.shopId), ["OWNER", "MANAGER"]);
      if (!auth.ok) return auth.response;
      const str = (key: string, fallback: string) =>
        typeof body[key] === "string" && (body[key] as string).trim()
          ? (body[key] as string).trim()
          : fallback;
      const optStr = (key: string, fallback?: string) =>
        typeof body[key] === "string" ? (body[key] as string).trim() : fallback;
      const num = (key: string, fallback: number, min = 0) =>
        typeof body[key] === "number" && Number.isFinite(body[key]) && (body[key] as number) >= min
          ? (body[key] as number)
          : fallback;

      if (typeof body.customerCarePhone === "string" && body.customerCarePhone.trim()) {
        if (!normalizeIndianMobile(body.customerCarePhone)) {
          return NextResponse.json(
            { error: "Customer Care Phone must be a valid 10-digit Indian mobile number (starting with 6–9)." },
            { status: 400 }
          );
        }
      }
      if (typeof body.customerCareWhatsapp === "string" && body.customerCareWhatsapp.trim()) {
        if (!normalizeIndianMobile(body.customerCareWhatsapp)) {
          return NextResponse.json(
            { error: "Customer Care WhatsApp must be a valid 10-digit Indian mobile number (starting with 6–9)." },
            { status: 400 }
          );
        }
      }

      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        shops: latest.shops.map((s) => {
          if (s.id !== body.shopId) return s;
          const nextCarePhone =
            typeof body.customerCarePhone === "string" && body.customerCarePhone.trim()
              ? normalizeIndianMobile(body.customerCarePhone) || s.customerCarePhone
              : s.customerCarePhone;
          const nextCareWa =
            typeof body.customerCareWhatsapp === "string"
              ? body.customerCareWhatsapp.trim()
                ? normalizeIndianMobile(body.customerCareWhatsapp) || s.customerCareWhatsapp
                : undefined
              : s.customerCareWhatsapp;
          const parsedLat =
            body.lat !== undefined && body.lat !== null && body.lat !== ""
              ? Number(body.lat)
              : NaN;
          const parsedLng =
            body.lng !== undefined && body.lng !== null && body.lng !== ""
              ? Number(body.lng)
              : NaN;
          const nextLat =
            Number.isFinite(parsedLat) && parsedLat >= -90 && parsedLat <= 90
              ? Number(parsedLat.toFixed(6))
              : s.lat;
          const nextLng =
            Number.isFinite(parsedLng) && parsedLng >= -180 && parsedLng <= 180
              ? Number(parsedLng.toFixed(6))
              : s.lng;
          const coordsChanged = nextLat !== s.lat || nextLng !== s.lng;
          const submittedMapsUrl =
            typeof body.mapsUrl === "string" && body.mapsUrl.trim()
              ? body.mapsUrl.trim()
              : "";
          const nextMapsUrl = submittedMapsUrl
            ? submittedMapsUrl
            : coordsChanged
            ? `https://www.google.com/maps?q=${nextLat},${nextLng}`
            : s.mapsUrl;
          return {
            ...s,
            name: str("name", s.name),
            tagline: str("tagline", s.tagline),
            coverImage: str("coverImage", s.coverImage),
            address: str("address", s.address),
            area: str("area", s.area || ""),
            landmark: str("landmark", s.landmark),
            city: str("city", s.city),
            pincode: str("pincode", s.pincode),
            lat: nextLat,
            lng: nextLng,
            mapsUrl: nextMapsUrl,
            phone: str("phone", s.phone),
            whatsapp: str("whatsapp", s.whatsapp),
            customerCarePhone: nextCarePhone,
            customerCareWhatsapp: nextCareWa,
            customerCareHours: str("customerCareHours", s.customerCareHours || "6:30 AM – 8:30 PM IST"),
            hours: str("hours", s.hours),
            isOpen: typeof body.isOpen === "boolean" ? body.isOpen : s.isOpen,
            ...(Array.isArray(body.shopCategories)
              ? {
                  shopCategories: Array.from(
                    new Set(
                      (body.shopCategories as unknown[])
                        .map(String)
                        .filter(
                          (c): c is ItemCategory =>
                            ALL_ITEM_CATEGORIES.includes(c as ItemCategory) &&
                            (!ITEM_CATEGORY_META[c as ItemCategory].requiresComplianceApproval ||
                              (s.shopCategories || []).includes(c as ItemCategory))
                        )
                    )
                  ),
                }
              : {}),
            ...(typeof body.halalCertified === "boolean"
              ? { halalCertified: body.halalCertified }
              : {}),
            ...(typeof body.seoTitle === "string"
              ? { seoTitle: body.seoTitle.trim().slice(0, 80) || undefined }
              : {}),
            ...(typeof body.seoDescription === "string"
              ? { seoDescription: body.seoDescription.trim().slice(0, 180) || undefined }
              : {}),
            ...(typeof body.googleBusinessProfileUrl === "string"
              ? {
                  googleBusinessProfileUrl:
                    body.googleBusinessProfileUrl.trim().startsWith("https://")
                      ? body.googleBusinessProfileUrl.trim().slice(0, 240)
                      : undefined,
                }
              : {}),
            deliveryEnabled:
              typeof body.deliveryEnabled === "boolean"
                ? body.deliveryEnabled
                : s.deliveryEnabled,
            hourlySlotCap:
              typeof body.hourlySlotCap === "number" && body.hourlySlotCap >= 1
                ? Math.round(body.hourlySlotCap)
                : s.hourlySlotCap,
            isSample: false,
            fssaiNumber: str("fssaiNumber", s.fssaiNumber),
            gstNumber: optStr("gstNumber", s.gstNumber),
            upiId: str("upiId", s.upiId),
            upiPayeeName: str("upiPayeeName", s.upiPayeeName),
            upiBankNote: optStr("upiBankNote", s.upiBankNote),
            upiEnabled: typeof body.upiEnabled === "boolean" ? body.upiEnabled : s.upiEnabled,
            customQrUrl: optStr("customQrUrl", s.customQrUrl),
            razorpayEnabled:
              typeof body.razorpayEnabled === "boolean"
                ? body.razorpayEnabled
                : s.razorpayEnabled,
            razorpayMode: body.razorpayMode === "live" ? "live" : body.razorpayMode === "test" ? "test" : s.razorpayMode,
            razorpayKeyId: optStr("razorpayKeyId", s.razorpayKeyId),
            codEnabled: typeof body.codEnabled === "boolean" ? body.codEnabled : s.codEnabled,
            codMaxLimit: Math.round(num("codMaxLimit", s.codMaxLimit ?? 2500, 0)),
            accentColor: str("accentColor", s.accentColor),
            maxDeliveryRadiusKm: num("maxDeliveryRadiusKm", s.maxDeliveryRadiusKm, 1),
            deliveryBaseFee: Math.round(num("deliveryBaseFee", s.deliveryBaseFee, 0)),
            deliveryPerKmFee: Math.round(num("deliveryPerKmFee", s.deliveryPerKmFee, 0)),
            freeDeliveryMinBill: Math.round(num("freeDeliveryMinBill", s.freeDeliveryMinBill, 0)),
            expressEtaNote: str("expressEtaNote", s.expressEtaNote),
            slotTimings: str("slotTimings", s.slotTimings),
          };
        }),
      }));
      return NextResponse.json({ shops: saved.shops.filter((s) => s.id === auth.owner.shopId) });
    }

    if (body.action === "set_shop_availability" && typeof body.shopId === "string") {
      const shopId = String(body.shopId);
      const auth = await requireOwnerForShop(state, shopId, ["OWNER", "MANAGER", "BILLING", "DISPATCH"]);
      if (!auth.ok) return auth.response;

      const newMode = String(body.openMode || "auto") as ShopOpenMode;
      if (newMode !== "auto" && newMode !== "force_open" && newMode !== "force_closed") {
        return NextResponse.json(
          { error: "Invalid openMode: must be 'auto', 'force_open', or 'force_closed'." },
          { status: 400 }
        );
      }

      const targetShop = state.shops.find((s) => s.id === shopId);
      if (!targetShop) {
        return NextResponse.json({ error: "Shop not found." }, { status: 404 });
      }
      const shopStatus = targetShop.status ?? "active";
      if (shopStatus !== "active" && newMode === "force_open") {
        return NextResponse.json(
          {
            error: `Cannot open shop while status is "${shopStatus}". Wait for Admin approval.`,
            code: "SHOP_STATUS_LOCKED",
          },
          { status: 403 }
        );
      }

      const nowIso = new Date().toISOString();
      const autoReopenAt =
        newMode === "force_closed" && typeof body.autoReopenAt === "string" && body.autoReopenAt.trim()
          ? body.autoReopenAt.trim()
          : null;
      const closedReason =
        newMode === "force_closed" && typeof body.closedReason === "string" && body.closedReason.trim()
          ? body.closedReason.trim().slice(0, 120)
          : null;

      const prevAvail = computeShopAvailability(targetShop, new Date());
      const nextAvail = computeShopAvailability(
        {
          ...targetShop,
          openMode: newMode,
          autoReopenAt,
          closedReason,
        },
        new Date()
      );

      const logEntry: ShopStatusLog = {
        id: crypto.randomUUID(),
        shopId,
        actorUserId: auth.owner.id,
        actorName: auth.owner.name,
        oldMode: targetShop.openMode ?? "auto",
        newMode,
        isOpen: nextAvail.isOpen,
        reason: closedReason || undefined,
        autoReopenAt: autoReopenAt || undefined,
        createdAt: nowIso,
      };

      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        shops: latest.shops.map((s) =>
          s.id !== shopId
            ? s
            : {
                ...s,
                openMode: newMode,
                isOpen: nextAvail.isOpen,
                autoReopenAt,
                closedReason,
                rushModeUntil: undefined,
                lastStatusChangedAt: nowIso,
                lastStatusChangedBy: auth.owner.id,
              }
        ),
        shopStatusLogs: [logEntry, ...(latest.shopStatusLogs || [])].slice(0, 100),
      }));

      // Alert admin ops when an active shop closes unexpectedly during scheduled hours
      if (shopStatus === "active" && newMode === "force_closed" && prevAvail.withinScheduledHours) {
        await raiseSecurityAlert(
          `Shop paused during scheduled hours: ${targetShop.name}`,
          `${auth.owner.name} paused orders (${closedReason || "No reason specified"})${
            autoReopenAt ? ` • Auto-reopen: ${autoReopenAt}` : " • Manual reopen"
          }`,
          "warning"
        ).catch(() => {});
      }

      return NextResponse.json({
        shops: saved.shops,
        shopStatusLogs: (saved.shopStatusLogs || [])
          .filter((l) => l.shopId === shopId)
          .slice(0, 20),
        availability: nextAvail,
      });
    }

    if (body.action === "update_operating_hours" && typeof body.shopId === "string") {
      const shopId = String(body.shopId);
      const auth = await requireOwnerForShop(state, shopId, ["OWNER", "MANAGER"]);
      if (!auth.ok) return auth.response;

      const rawHours = body.operatingHours as OperatingHours | undefined;
      if (!rawHours || typeof rawHours !== "object") {
        return NextResponse.json({ error: "Operating hours object is required." }, { status: 400 });
      }
      const normalizedHours: OperatingHours = {
        ...DEFAULT_OPERATING_HOURS,
        ...rawHours,
        timezone: "Asia/Kolkata",
      };
      const validationErr = validateOperatingHours(normalizedHours);
      if (validationErr) {
        return NextResponse.json({ error: validationErr }, { status: 400 });
      }

      const targetShop = state.shops.find((s) => s.id === shopId);
      if (!targetShop) {
        return NextResponse.json({ error: "Shop not found." }, { status: 404 });
      }

      const nextMode: ShopOpenMode =
        body.switchToAuto === true ? "auto" : targetShop.openMode ?? "auto";
      const nextAvail = computeShopAvailability(
        {
          ...targetShop,
          openMode: nextMode,
          autoReopenAt: nextMode === "auto" ? null : targetShop.autoReopenAt,
          closedReason: nextMode === "auto" ? null : targetShop.closedReason,
          operatingHours: normalizedHours,
        },
        new Date()
      );
      const nowIso = new Date().toISOString();

      const logEntry: ShopStatusLog = {
        id: crypto.randomUUID(),
        shopId,
        actorUserId: auth.owner.id,
        actorName: auth.owner.name,
        oldMode: targetShop.openMode ?? "auto",
        newMode: nextMode,
        isOpen: nextAvail.isOpen,
        reason: "Updated weekly operating hours",
        createdAt: nowIso,
      };

      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        shops: latest.shops.map((s) =>
          s.id !== shopId
            ? s
            : {
                ...s,
                operatingHours: normalizedHours,
                hours: summarizeOperatingHours(normalizedHours),
                openMode: nextMode,
                autoReopenAt: nextMode === "auto" ? null : s.autoReopenAt,
                closedReason: nextMode === "auto" ? null : s.closedReason,
                isOpen: nextAvail.isOpen,
                lastStatusChangedAt: nowIso,
                lastStatusChangedBy: auth.owner.id,
              }
        ),
        shopStatusLogs: [logEntry, ...(latest.shopStatusLogs || [])].slice(0, 100),
      }));

      return NextResponse.json({
        shops: saved.shops,
        shopStatusLogs: (saved.shopStatusLogs || [])
          .filter((l) => l.shopId === shopId)
          .slice(0, 20),
        availability: nextAvail,
      });
    }

    if (body.action === "update_slot_settings" && typeof body.shopId === "string") {
      const shopId = String(body.shopId);
      const auth = await requireOwnerForShop(state, shopId, ["OWNER", "MANAGER"]);
      if (!auth.ok) return auth.response;

      const rawSlots = Array.isArray(body.timeSlots) ? (body.timeSlots as ShopTimeSlot[]) : undefined;
      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        shops: latest.shops.map((s) => {
          if (s.id !== shopId) return s;
          return {
            ...s,
            allowDelivery: typeof body.allowDelivery === "boolean" ? body.allowDelivery : s.allowDelivery,
            allowPickup: typeof body.allowPickup === "boolean" ? body.allowPickup : s.allowPickup,
            allowTomorrowPreorder:
              typeof body.allowTomorrowPreorder === "boolean"
                ? body.allowTomorrowPreorder
                : s.allowTomorrowPreorder,
            allowPreorderWhenClosed:
              typeof body.allowPreorderWhenClosed === "boolean"
                ? body.allowPreorderWhenClosed
                : s.allowPreorderWhenClosed,
            slotCutoffMinutes:
              typeof body.slotCutoffMinutes === "number" && body.slotCutoffMinutes >= 0
                ? Math.round(body.slotCutoffMinutes)
                : s.slotCutoffMinutes,
            tomorrowBookingCutoffTime:
              body.tomorrowBookingCutoffTime === null
                ? null
                : typeof body.tomorrowBookingCutoffTime === "string"
                ? body.tomorrowBookingCutoffTime.trim() || null
                : s.tomorrowBookingCutoffTime,
            pickupInstructions:
              typeof body.pickupInstructions === "string"
                ? body.pickupInstructions.trim() || null
                : s.pickupInstructions,
            tomorrowPaymentMode:
              body.tomorrowPaymentMode === "token_required" ||
              body.tomorrowPaymentMode === "full_prepaid_only" ||
              body.tomorrowPaymentMode === "cod_allowed"
                ? body.tomorrowPaymentMode
                : s.tomorrowPaymentMode,
            tomorrowTokenType:
              body.tomorrowTokenType === "fixed" || body.tomorrowTokenType === "percent"
                ? body.tomorrowTokenType
                : s.tomorrowTokenType,
            tomorrowTokenValue:
              typeof body.tomorrowTokenValue === "number" && body.tomorrowTokenValue >= 0
                ? body.tomorrowTokenValue
                : s.tomorrowTokenValue,
            tomorrowTokenMinAmount:
              typeof body.tomorrowTokenMinAmount === "number" && body.tomorrowTokenMinAmount >= 0
                ? Math.round(body.tomorrowTokenMinAmount)
                : s.tomorrowTokenMinAmount,
            tomorrowTokenMaxAmount:
              body.tomorrowTokenMaxAmount === null
                ? null
                : typeof body.tomorrowTokenMaxAmount === "number" && body.tomorrowTokenMaxAmount > 0
                ? Math.round(body.tomorrowTokenMaxAmount)
                : s.tomorrowTokenMaxAmount,
            tomorrowTokenOrderThreshold:
              typeof body.tomorrowTokenOrderThreshold === "number" && body.tomorrowTokenOrderThreshold >= 0
                ? Math.round(body.tomorrowTokenOrderThreshold)
                : s.tomorrowTokenOrderThreshold,
            tomorrowCancelCutoffTime:
              typeof body.tomorrowCancelCutoffTime === "string" && body.tomorrowCancelCutoffTime.trim()
                ? body.tomorrowCancelCutoffTime.trim()
                : s.tomorrowCancelCutoffTime,
            tokenHoldMinutes:
              typeof body.tokenHoldMinutes === "number" && body.tokenHoldMinutes >= 5
                ? Math.round(body.tokenHoldMinutes)
                : s.tokenHoldMinutes,
            timeSlots: rawSlots && rawSlots.length > 0 ? rawSlots : s.timeSlots,
          };
        }),
      }));
      return NextResponse.json({ shops: saved.shops });
    }

    if (body.action === "update_product_slot_pricing" && typeof body.productId === "string") {
      const targetProd = state.products.find((p) => p.id === body.productId);
      if (!targetProd) return NextResponse.json({ error: "Product not found." }, { status: 404 });
      const auth = await requireOwnerForShop(state, targetProd.shopId);
      if (!auth.ok) return auth.response;

      const optNum = (v: unknown) =>
        v === null || v === "" ? null : Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.round(Number(v)) : undefined;
      const morning = optNum(body.morningPricePerKg);
      const evening = optNum(body.eveningPricePerKg);
      const tomorrow = optNum(body.tomorrowPricePerKg);
      const note = typeof body.slotPricingNote === "string" ? body.slotPricingNote.trim() || null : targetProd.slotPricingNote;

      const nowIso = new Date().toISOString();
      const histEntries: Array<{ id: string; productId: string; priceBucket: "morning" | "evening" | "tomorrow"; pricePerKg: number; recordedAt: string }> = [];
      if (typeof morning === "number") histEntries.push({ id: crypto.randomUUID(), productId: targetProd.id, priceBucket: "morning", pricePerKg: morning, recordedAt: nowIso });
      if (typeof evening === "number") histEntries.push({ id: crypto.randomUUID(), productId: targetProd.id, priceBucket: "evening", pricePerKg: evening, recordedAt: nowIso });
      if (typeof tomorrow === "number") histEntries.push({ id: crypto.randomUUID(), productId: targetProd.id, priceBucket: "tomorrow", pricePerKg: tomorrow, recordedAt: nowIso });

      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        products: latest.products.map((p) =>
          p.id !== targetProd.id
            ? p
            : {
                ...p,
                morningPricePerKg: morning !== undefined ? morning : p.morningPricePerKg,
                eveningPricePerKg: evening !== undefined ? evening : p.eveningPricePerKg,
                tomorrowPricePerKg: tomorrow !== undefined ? tomorrow : p.tomorrowPricePerKg,
                slotPricingNote: note,
              }
        ),
        productPriceHistory: [...histEntries, ...(latest.productPriceHistory || [])].slice(0, 500),
      }));
      return NextResponse.json({
        products: saved.products.filter((p) => p.shopId === auth.owner.shopId),
      });
    }

    if (body.action === "mark_ready_for_pickup" && typeof body.orderId === "string") {
      const targetOrder = state.orders.find((o) => o.id === body.orderId);
      if (!targetOrder) return NextResponse.json({ error: "Order not found." }, { status: 404 });
      const auth = await requireOwnerForShop(state, targetOrder.shopId);
      if (!auth.ok) return auth.response;

      if (targetOrder.orderType !== "Pickup" && targetOrder.fulfillmentType !== "pickup") {
        return NextResponse.json(
          { error: "Only Self-Pickup orders can be marked Ready for Pickup." },
          { status: 400 }
        );
      }
      if (
        targetOrder.orderStatus === "Picked Up" ||
        targetOrder.orderStatus === "Delivered" ||
        targetOrder.orderStatus === "Cancelled" ||
        targetOrder.orderStatus === "Rejected"
      ) {
        return NextResponse.json(
          { error: `Order is already "${targetOrder.orderStatus}".` },
          { status: 409 }
        );
      }
      const nowIso = new Date().toISOString();
      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        orders: latest.orders.map((o) =>
          o.id !== targetOrder.id
            ? o
            : { ...o, orderStatus: "Ready for Pickup", readyForPickupAt: nowIso }
        ),
      }));
      return NextResponse.json({
        orders: saved.orders.filter((o) => o.shopId === auth.owner.shopId),
      });
    }

    if (body.action === "collect_balance" && typeof body.orderId === "string") {
      const targetOrder = state.orders.find((o) => o.id === body.orderId);
      if (!targetOrder) return NextResponse.json({ error: "Order not found." }, { status: 404 });
      const auth = await requireOwnerForShop(state, targetOrder.shopId);
      if (!auth.ok) return auth.response;

      if (
        targetOrder.paymentStatus === "PAID" ||
        targetOrder.paymentStatus === "REFUNDED" ||
        targetOrder.paymentStatus === "FAILED"
      ) {
        return NextResponse.json(
          { error: `Cannot collect balance on order with payment status "${targetOrder.paymentStatus}".` },
          { status: 409 }
        );
      }
      const isAllowedBalanceCollection =
        targetOrder.paymentStatus === "COD" ||
        targetOrder.paymentStage === "token_paid" ||
        targetOrder.paymentStatus === "PARTIAL";
      if (!isAllowedBalanceCollection) {
        return NextResponse.json(
          { error: "Verify the initial payment proof or wait for Razorpay confirmation before collecting balance." },
          { status: 400 }
        );
      }

      const method =
        body.balancePaymentMethod === "upi_qr" || body.balancePaymentMethod === "razorpay"
          ? body.balancePaymentMethod
          : "cash";
      const dueInr =
        (targetOrder.balanceDueAmount ?? 0) > 0
          ? Number(targetOrder.balanceDueAmount)
          : Math.max(0, Number(targetOrder.grandTotal) - Number(targetOrder.amountPaid || 0));
      const nowIso = new Date().toISOString();
      const balEvent = makePaymentEvent({
        orderId: targetOrder.id,
        shopId: targetOrder.shopId,
        invoiceNumber: targetOrder.invoiceNumber,
        eventType: "balance_collected",
        paymentMethod: method === "razorpay" ? "RAZORPAY" : method === "upi_qr" ? "UPI_QR" : "COD",
        status: "PAID",
        expectedAmountPaise: Math.round(dueInr * 100),
        receivedAmountPaise: Math.round(dueInr * 100),
        mismatchFlag: false,
        actor: auth.owner.name,
        notes: `Balance ₹${dueInr} collected via ${method}.`,
      });
      const saved = await mutateMarketplace((latest) => ({
        ...latest,
        orders: latest.orders.map((o) =>
          o.id !== targetOrder.id
            ? o
            : {
                ...o,
                balancePaymentMethod: method,
                balanceCollectedAt: nowIso,
                balanceCollectedBy: auth.owner.id,
                balanceDueAmount: 0,
                amountPaid: o.grandTotal,
                paidAmountPaise: Math.round(o.grandTotal * 100),
                paymentStage: "fully_paid",
                paymentStatus: "PAID",
              }
        ),
        paymentEvents: [balEvent, ...latest.paymentEvents],
      }));
      return NextResponse.json({
        orders: saved.orders.filter((o) => o.shopId === auth.owner.shopId),
      });
    }

    return NextResponse.json({ error: "Unsupported PATCH action." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }
}
