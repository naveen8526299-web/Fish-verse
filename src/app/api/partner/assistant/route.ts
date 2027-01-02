import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { readMarketplace } from "@/lib/marketplace";
import { getAuthenticatedOwner } from "@/lib/owner-auth";
import { checkSharedRateLimit } from "@/lib/rate-limit";
import { rateLimitExceededResponse } from "@/lib/security";
import {
  answerBusinessQuestion,
  computeDemandForecast,
  computeSmartInventoryAlerts,
  generateBilingualAdCopy,
} from "@/lib/intelligence-engine";

/**
 * FissoFish Business Assistant API (₹0/month deterministic engine).
 * Strictly owner-isolated to owner.shopId (or AAL2 admin with ?shopId=).
 * Zero customer PII sent to any external AI provider.
 */
export async function GET(request: Request) {
  const [state, adminSess] = await Promise.all([
    readMarketplace(),
    getAdminSession().catch(() => null),
  ]);
  const owner = await getAuthenticatedOwner(state);
  const isAdmin = Boolean(adminSess && adminSess.user.aal === "aal2");
  if (!owner && !isAdmin) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const url = new URL(request.url);
  const shopId = isAdmin && url.searchParams.get("shopId")
    ? url.searchParams.get("shopId")!
    : owner!.shopId;
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) return NextResponse.json({ error: "Shop not found." }, { status: 404 });

  const shopProducts = state.products.filter((p) => p.shopId === shopId);
  const shopOrders = state.orders.filter((o) => o.shopId === shopId);

  return NextResponse.json({
    shopId,
    shopName: shop.name,
    engine: "deterministic_sql",
    inventoryAlerts: computeSmartInventoryAlerts(shopProducts, shopOrders),
    demandForecast: computeDemandForecast(shopOrders),
    summaryAnswer: answerBusinessQuestion("top selling products", shopProducts, shopOrders),
  });
}

export async function POST(request: Request) {
  const state = await readMarketplace();
  const [owner, adminSess] = await Promise.all([
    getAuthenticatedOwner(state),
    getAdminSession().catch(() => null),
  ]);
  const isAdmin = Boolean(adminSess && adminSess.user.aal === "aal2");
  if (!owner && !isAdmin) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const shopId = owner?.shopId || "";
  if (!isAdmin) {
    const rl = await checkSharedRateLimit({
      scope: "partner_assistant",
      identifier: shopId,
      maxHits: 60,
      windowSeconds: 300,
    });
    if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSec);
  }

  const body = (await request.json().catch(() => ({}))) as {
    action?: "ask" | "generate_copy";
    shopId?: string;
    question?: string;
    productId?: string;
    productName?: string;
    tamilName?: string;
    occasion?: "daily" | "weekend" | "family" | "festival";
  };

  const effectiveShopId = isAdmin && body.shopId ? String(body.shopId) : owner!.shopId;
  const shop = state.shops.find((s) => s.id === effectiveShopId);
  if (!shop) return NextResponse.json({ error: "Shop not found." }, { status: 404 });

  const shopProducts = state.products.filter((p) => p.shopId === effectiveShopId);
  const shopOrders = state.orders.filter((o) => o.shopId === effectiveShopId);

  if (body.action === "generate_copy") {
    const selected = body.productId
      ? shopProducts.find((p) => p.id === body.productId)
      : undefined;
    if (body.productId && !selected) {
      return NextResponse.json({ error: "Product not found in this shop." }, { status: 403 });
    }
    const copy = generateBilingualAdCopy({
      shopName: shop.name,
      productName: selected?.name || String(body.productName || "").trim(),
      tamilName: selected?.tamilName || body.tamilName,
      category: selected?.itemCategory,
      pricePerKg: selected?.pricePerKg,
      cuts: selected?.cutOptions,
      occasion: body.occasion,
    });
    return NextResponse.json({ ok: true, copy });
  }

  const question = String(body.question || "").trim().slice(0, 200);
  if (!question) {
    return NextResponse.json({ error: "Please enter a question." }, { status: 400 });
  }
  const result = answerBusinessQuestion(question, shopProducts, shopOrders);
  return NextResponse.json({ ok: true, result });
}
