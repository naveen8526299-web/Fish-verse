import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { readMarketplace } from "@/lib/marketplace";
import { getAuthenticatedOwner } from "@/lib/owner-auth";
import {
  getShopCategoriesList,
  ITEM_CATEGORY_META,
} from "@/lib/marketplace-types";

/**
 * AI-Assisted Bilingual SEO Draft Generator (Review-Before-Publish).
 * Generates honest, fact-grounded drafts strictly from real saved shop/product attributes.
 * Never fabricates reviews, ratings, fake addresses, or misleading claims.
 */
export async function POST(request: Request) {
  const [state, adminSess] = await Promise.all([
    readMarketplace(),
    getAdminSession().catch(() => null),
  ]);
  const owner = await getAuthenticatedOwner(state);
  const isAdmin = Boolean(adminSess && adminSess.user.aal === "aal2");
  if (!owner && !isAdmin) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = (await request.json()) as {
    mode?: "shop" | "product";
    shopId?: string;
    productName?: string;
    productTamilName?: string;
    category?: string;
    cutOptions?: string[];
  };

  const shopId = isAdmin && body.shopId ? String(body.shopId) : owner?.shopId || "";
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) {
    return NextResponse.json({ error: "Shop not found." }, { status: 404 });
  }

  const locality = shop.area?.trim() || shop.city?.trim() || "Coimbatore";
  const cats = getShopCategoriesList(shop);
  const catNamesEn = cats.map((c) => ITEM_CATEGORY_META[c].labelEn).join(", ");
  const catNamesTa = cats.map((c) => ITEM_CATEGORY_META[c].labelTa).join(", ");

  if (body.mode === "product" && body.productName) {
    const pName = String(body.productName).trim();
    const pTa = String(body.productTamilName || "").trim();
    const cuts = Array.isArray(body.cutOptions) && body.cutOptions.length > 0
      ? body.cutOptions.join(", ")
      : "custom cuts";
    const title = `${pName}${pTa ? ` (${pTa})` : ""} in ${locality} | ${shop.name}`;
    const descEn = `Order fresh ${pName} from ${shop.name} in ${locality}, Coimbatore. Cleaned and cut to order (${cuts}) with transparent pack pricing.`;
    const descTa = `${locality} ${shop.name}-ல் புதிய ${pTa || pName}. ${cuts} விருப்பங்களுடன் சுத்தம் செய்து தரப்படும்.`;
    return NextResponse.json({
      ok: true,
      reviewRequired: true,
      draft: {
        seoTitle: title.slice(0, 65),
        metaDescription: descEn.slice(0, 158),
        descriptionEn: descEn,
        descriptionTa: descTa,
        imageAlt: `Fresh ${pName}${pTa ? ` ${pTa}` : ""} sold at ${shop.name}, ${locality}, Coimbatore`,
        keywords: [
          `${pName.toLowerCase()} ${locality.toLowerCase()}`,
          `fresh ${pName.toLowerCase()} coimbatore`,
          `${shop.name.toLowerCase()}`,
          ...(pTa ? [pTa] : []),
        ],
      },
    });
  }

  const seoTitle = `${shop.name} — Fresh ${catNamesEn} in ${locality}, Coimbatore`.slice(0, 65);
  const metaDesc =
    `Shop fresh ${catNamesEn.toLowerCase()} at ${shop.name} in ${locality}, Coimbatore.` +
    `${shop.hours ? ` Open ${shop.hours}.` : ""} Custom cuts, transparent weights & local delivery or pickup.`.slice(0, 158);
  const descriptionEn =
    `${shop.name} serves ${locality}, Coimbatore with fresh ${catNamesEn.toLowerCase()}. ` +
    `${shop.halalCertified ? "Halal-certified cuts available. " : ""}` +
    `Order online for custom cleaning, transparent 250g/500g/1kg packs, pickup, or local delivery.`;
  const descriptionTa =
    `${locality}, கோவையில் உள்ள ${shop.name}-ல் புதிய ${catNamesTa}. ` +
    `சுத்தமான வெட்டு, 250g / 500g / 1kg தெளிவான விலை மற்றும் நேரடி சேகரிப்பு / டெலிவரி.`;

  return NextResponse.json({
    ok: true,
    reviewRequired: true,
    draft: {
      seoTitle,
      metaDescription: metaDesc.slice(0, 158),
      descriptionEn,
      descriptionTa,
      imageAlt: `${shop.name} fresh ${catNamesEn.toLowerCase()} shop in ${locality}, Coimbatore`,
      keywords: [
        `${shop.name.toLowerCase()}`,
        `${locality.toLowerCase()} ${cats[0] || "fish"} shop`,
        `fresh ${cats[0] || "fish"} ${locality.toLowerCase()} coimbatore`,
        ...cats.map((c) => `${ITEM_CATEGORY_META[c].labelEn.toLowerCase()} coimbatore`),
      ],
    },
  });
}
