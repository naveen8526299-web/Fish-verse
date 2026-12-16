import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  calculateEtaAndFee,
  isUuid,
  MarketplaceOffer,
  MarketplaceOrder,
  MarketplaceProduct,
  MarketplaceReview,
  OrderLineItem,
  OrderStatus,
  readMarketplace,
  writeMarketplace,
} from "@/lib/marketplace";

export async function GET() {
  const state = await readMarketplace();
  // Never expose owner password hashes publicly
  return NextResponse.json(
    {
      updatedAt: state.updatedAt,
      shops: state.shops,
      products: state.products,
      offers: state.offers,
      orders: state.orders,
      reviews: state.reviews,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const state = await readMarketplace();

    if (body.action === "create_order") {
      const shopId = String(body.shopId || "");
      const shop = state.shops.find((s) => s.id === shopId);
      if (!shop) {
        return NextResponse.json({ error: "Shop not found." }, { status: 404 });
      }

      const rawItems = Array.isArray(body.items) ? body.items : [];
      if (rawItems.length === 0) {
        return NextResponse.json({ error: "Cart cannot be empty." }, { status: 400 });
      }

      const verifiedItems: OrderLineItem[] = [];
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
        const lineTotal = Math.round((product.pricePerKg * weightGrams) / 1000);
        subtotal += lineTotal;
        verifiedItems.push({
          productId: product.id,
          name: product.name,
          waterType: product.waterType,
          cutStyle: String(entry.cutStyle || product.cutOptions[0] || "Curry Cut"),
          weightGrams,
          ratePerKg: product.pricePerKg,
          lineTotal,
        });
      }

      const isWalkIn = Boolean(body.isWalkIn);
      const userLat = typeof body.userLat === "number" ? body.userLat : shop.lat;
      const userLng = typeof body.userLng === "number" ? body.userLng : shop.lng;
      const {
        distanceKm,
        etaMins,
        deliveryFee: rawDeliveryFee,
      } = isWalkIn
        ? { distanceKm: 0, etaMins: 0, deliveryFee: 0 }
        : calculateEtaAndFee(shop, userLat, userLng);

      let discountAmount = 0;
      let deliveryFee = rawDeliveryFee;
      let appliedOfferCode: string | undefined;

      if (typeof body.couponCode === "string" && body.couponCode.trim()) {
        const code = body.couponCode.trim().toUpperCase();
        const offer = state.offers.find(
          (o) => o.active && o.couponCode.toUpperCase() === code && subtotal >= o.minBillAmount
        );
        if (offer) {
          appliedOfferCode = offer.couponCode;
          if (offer.discountType === "percent") {
            const calc = Math.round((subtotal * offer.discountValue) / 100);
            discountAmount = offer.maxDiscount ? Math.min(offer.maxDiscount, calc) : calc;
          } else if (offer.discountType === "flat") {
            discountAmount = Math.min(subtotal, offer.discountValue);
          } else if (offer.discountType === "free_delivery") {
            deliveryFee = 0;
          }
        }
      }

      const taxable = Math.max(0, subtotal - discountAmount);
      const gstAmount = 0;
      const grandTotal = Math.max(0, taxable + deliveryFee + gstAmount);

      const invoiceNumber = `FV-INV-${Math.floor(2100 + Math.random() * 7800)}`;
      const paymentMethod = body.paymentMethod === "COD" ? "COD" : "PAYMENT_LINK";
      const paymentStatus =
        paymentMethod === "COD" ? "COD" : body.paymentConfirmed === true ? "PAID" : "PENDING";

      const order: MarketplaceOrder = {
        id: crypto.randomUUID(),
        invoiceNumber,
        shopId: shop.id,
        shopName: shop.name,
        customerName: String(body.customerName || "Customer").trim() || "Customer",
        customerPhone: String(body.customerPhone || "+91 98400 00000").trim(),
        deliveryAddress: isWalkIn
          ? "Walk-in Counter Billing"
          : String(body.deliveryAddress || "Chennai").trim(),
        distanceKm,
        detectedEtaMins: etaMins,
        deliverySlot: String(
          body.deliverySlot || (isWalkIn ? "Counter Pickup" : "Express Delivery")
        ),
        items: verifiedItems,
        subtotal,
        discountAmount,
        appliedOfferCode,
        deliveryFee,
        gstAmount,
        grandTotal,
        paymentMethod,
        paymentStatus,
        paymentLinkUrl: `upi://pay?pa=${encodeURIComponent(shop.upiId)}&pn=${encodeURIComponent(
          shop.name
        )}&am=${grandTotal}&cu=INR&tn=${encodeURIComponent(invoiceNumber)}`,
        orderStatus: isWalkIn ? "Delivered" : "Order Received",
        isWalkIn,
        createdAt: new Date().toISOString(),
      };

      await writeMarketplace({
        ...state,
        orders: [order, ...state.orders].slice(0, 80),
      });

      return NextResponse.json({ order });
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

      const review: MarketplaceReview = {
        id: crypto.randomUUID(),
        shopId: shop.id,
        productId: product?.id,
        productName: product?.name,
        customerName: String(body.customerName || "Verified Buyer").trim() || "Verified Buyer",
        rating,
        tags: Array.isArray(body.tags) ? body.tags.map(String).slice(0, 4) : ["Super Fresh"],
        comment: String(body.comment || "Fresh catch and clean cut.").trim(),
        verifiedBuyer: true,
        createdAt: "Just now",
      };

      const shopReviews = [review, ...state.reviews.filter((r) => r.shopId === shop.id)];
      const avgRating = Number(
        (shopReviews.reduce((s, r) => s + r.rating, 0) / shopReviews.length).toFixed(1)
      );

      const saved = await writeMarketplace({
        ...state,
        reviews: [review, ...state.reviews].slice(0, 80),
        shops: state.shops.map((s) =>
          s.id === shop.id ? { ...s, rating: avgRating, reviewCount: s.reviewCount + 1 } : s
        ),
      });

      return NextResponse.json({ review, shops: saved.shops, reviews: saved.reviews });
    }

    if (body.action === "confirm_payment" && typeof body.orderId === "string") {
      const saved = await writeMarketplace({
        ...state,
        orders: state.orders.map((o) =>
          o.id === body.orderId ? { ...o, paymentStatus: "PAID" } : o
        ),
      });
      return NextResponse.json({ orders: saved.orders });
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
      const allowed: OrderStatus[] = [
        "Order Received",
        "Cleaning & Cutting",
        "Out for Delivery",
        "Delivered",
      ];
      const nextStatus = allowed.includes(body.orderStatus as OrderStatus)
        ? (body.orderStatus as OrderStatus)
        : "Cleaning & Cutting";

      const saved = await writeMarketplace({
        ...state,
        orders: state.orders.map((o) =>
          o.id === body.orderId ? { ...o, orderStatus: nextStatus } : o
        ),
      });
      return NextResponse.json({ orders: saved.orders });
    }

    if (body.action === "update_product") {
      const pid = body.productId;
      if (!isUuid(pid)) {
        return NextResponse.json({ error: "Invalid productId UUID." }, { status: 400 });
      }
      const saved = await writeMarketplace({
        ...state,
        products: state.products.map((p) => {
          if (p.id !== pid) return p;
          return {
            ...p,
            pricePerKg:
              typeof body.pricePerKg === "number" && body.pricePerKg >= 0
                ? Math.round(body.pricePerKg)
                : p.pricePerKg,
            stockGrams:
              typeof body.stockGrams === "number" && body.stockGrams >= 0
                ? Math.round(body.stockGrams)
                : p.stockGrams,
            inStock: typeof body.inStock === "boolean" ? body.inStock : p.inStock,
            caughtToday: typeof body.caughtToday === "boolean" ? body.caughtToday : p.caughtToday,
          };
        }),
      });
      return NextResponse.json({ products: saved.products });
    }

    if (body.action === "add_product") {
      const shopId = String(body.shopId || "");
      if (!state.shops.some((s) => s.id === shopId)) {
        return NextResponse.json({ error: "Invalid shopId." }, { status: 400 });
      }
      const waterType = body.waterType === "DAM FISH" ? "DAM FISH" : "SEA FISH";
      const baseTag = waterType === "DAM FISH" ? "Dam Fish" : "Sea Fish";
      const cutOptions =
        Array.isArray(body.cutOptions) && body.cutOptions.length > 0
          ? body.cutOptions.map(String)
          : ["Curry Cut", "Fry Slices", "Whole Cleaned"];

      const newProduct: MarketplaceProduct = {
        id: crypto.randomUUID(),
        shopId,
        name: String(body.name || "Fresh Catch").trim(),
        tamilName: String(body.tamilName || "புதிய மீன்").trim(),
        waterType,
        categoryTags: [baseTag, ...cutOptions],
        pricePerKg: Math.max(50, Math.round(Number(body.pricePerKg || 450))),
        stockGrams: Math.max(0, Math.round(Number(body.stockGrams || 10000))),
        inStock: true,
        caughtToday: true,
        rating: 4.8,
        ratingCount: 1,
        description: String(
          body.description || "Fresh morning catch cleaned and custom-cut to order."
        ).trim(),
        cutOptions,
        imageUrl: String(body.imageUrl || "/images/seer-fish.jpg"),
      };

      const saved = await writeMarketplace({
        ...state,
        products: [newProduct, ...state.products],
      });
      return NextResponse.json({ product: newProduct, products: saved.products });
    }

    if (body.action === "create_offer") {
      const offer: MarketplaceOffer = {
        id: crypto.randomUUID(),
        shopId: String(body.shopId || state.shops[0].id),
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
      };
      const saved = await writeMarketplace({
        ...state,
        offers: [offer, ...state.offers],
      });
      return NextResponse.json({ offer, offers: saved.offers });
    }

    if (body.action === "toggle_offer" && typeof body.offerId === "string") {
      const saved = await writeMarketplace({
        ...state,
        offers: state.offers.map((o) =>
          o.id === body.offerId ? { ...o, active: !o.active } : o
        ),
      });
      return NextResponse.json({ offers: saved.offers });
    }

    if (body.action === "delete_offer" && typeof body.offerId === "string") {
      const saved = await writeMarketplace({
        ...state,
        offers: state.offers.filter((o) => o.id !== body.offerId),
      });
      return NextResponse.json({ offers: saved.offers });
    }

    if (body.action === "update_shop" && typeof body.shopId === "string") {
      const saved = await writeMarketplace({
        ...state,
        shops: state.shops.map((s) => {
          if (s.id !== body.shopId) return s;
          return {
            ...s,
            name: typeof body.name === "string" && body.name.trim() ? body.name.trim() : s.name,
            tagline:
              typeof body.tagline === "string" && body.tagline.trim()
                ? body.tagline.trim()
                : s.tagline,
            coverImage:
              typeof body.coverImage === "string" && body.coverImage.trim()
                ? body.coverImage.trim()
                : s.coverImage,
            address:
              typeof body.address === "string" && body.address.trim()
                ? body.address.trim()
                : s.address,
            mapsUrl:
              typeof body.mapsUrl === "string" && body.mapsUrl.trim()
                ? body.mapsUrl.trim()
                : s.mapsUrl,
            phone:
              typeof body.phone === "string" && body.phone.trim() ? body.phone.trim() : s.phone,
            whatsapp:
              typeof body.whatsapp === "string" && body.whatsapp.trim()
                ? body.whatsapp.trim()
                : s.whatsapp,
            fssaiNumber:
              typeof body.fssaiNumber === "string" && body.fssaiNumber.trim()
                ? body.fssaiNumber.trim()
                : s.fssaiNumber,
            upiId:
              typeof body.upiId === "string" && body.upiId.trim() ? body.upiId.trim() : s.upiId,
            accentColor:
              typeof body.accentColor === "string" && body.accentColor.trim()
                ? body.accentColor.trim()
                : s.accentColor,
            deliveryBaseFee:
              typeof body.deliveryBaseFee === "number" && body.deliveryBaseFee >= 0
                ? Math.round(body.deliveryBaseFee)
                : s.deliveryBaseFee,
            deliveryPerKmFee:
              typeof body.deliveryPerKmFee === "number" && body.deliveryPerKmFee >= 0
                ? Math.round(body.deliveryPerKmFee)
                : s.deliveryPerKmFee,
          };
        }),
      });
      return NextResponse.json({ shops: saved.shops });
    }

    return NextResponse.json({ error: "Unsupported PATCH action." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }
}
