import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ensureCommerceV3Schema } from "@/lib/commerce-v3-db";
import { getAdminSql } from "@/lib/admin-db";
import { readMarketplace } from "@/lib/marketplace";
import { getAuthenticatedOwner } from "@/lib/owner-auth";
import { sanitizeHttpsUrl } from "@/lib/sanitize";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const productId = String(url.searchParams.get("productId") || "").trim();
  if (!productId) {
    return NextResponse.json({ error: "productId is required." }, { status: 400 });
  }
  await ensureCommerceV3Schema();
  const sql = getAdminSql();
  const [variants, media, customisationOptions] = await Promise.all([
    sql`
      SELECT id, product_id, shop_id, label, weight_grams, price_inr, unit_mode, in_stock, sort_order
      FROM product_variants
      WHERE product_id = ${productId}
      ORDER BY sort_order ASC, weight_grams ASC NULLS LAST
    `,
    sql`
      SELECT id, product_id, shop_id, image_url, alt_text, is_primary, sort_order
      FROM product_media
      WHERE product_id = ${productId}
      ORDER BY is_primary DESC, sort_order ASC
    `,
    sql`
      SELECT id, product_id, shop_id, group_name, option_label, extra_charge_inr, is_default, in_stock, sort_order
      FROM product_customisation_options
      WHERE product_id = ${productId}
      ORDER BY group_name ASC, sort_order ASC
    `,
  ]);
  return NextResponse.json({ variants, media, customisationOptions });
}

export async function POST(request: Request) {
  const state = await readMarketplace();
  const owner = await getAuthenticatedOwner(state);
  if (!owner) {
    return NextResponse.json({ error: "Partner authentication required." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    productId?: string;
    subcategorySlug?: string | null;
    isFeatured?: boolean;
    variants?: Array<{
      label: string;
      weightGrams?: number | null;
      priceInr: number;
      unitMode?: "weight" | "piece" | "pack";
      inStock?: boolean;
    }>;
    media?: Array<{
      imageUrl: string;
      altText?: string;
      isPrimary?: boolean;
    }>;
    customisationOptions?: Array<{
      groupName: string;
      optionLabel: string;
      extraChargeInr?: number;
      isDefault?: boolean;
      inStock?: boolean;
    }>;
  };

  const productId = String(body.productId || "").trim();
  const product = state.products.find((p) => p.id === productId);
  if (!product) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }
  if (product.shopId !== owner.shopId) {
    return NextResponse.json(
      { error: "Forbidden: product belongs to another shop." },
      { status: 403 }
    );
  }

  await ensureCommerceV3Schema();
  const sql = getAdminSql();

  if (typeof body.subcategorySlug === "string" || typeof body.isFeatured === "boolean") {
    await sql`
      INSERT INTO product_commerce_settings (product_id, shop_id, subcategory_slug, is_featured)
      VALUES (
        ${productId},
        ${owner.shopId},
        ${typeof body.subcategorySlug === "string" ? body.subcategorySlug.trim().toLowerCase() || null : null},
        ${Boolean(body.isFeatured)}
      )
      ON CONFLICT (product_id) DO UPDATE SET
        subcategory_slug = COALESCE(EXCLUDED.subcategory_slug, product_commerce_settings.subcategory_slug),
        is_featured = COALESCE(${typeof body.isFeatured === "boolean" ? body.isFeatured : null}, product_commerce_settings.is_featured)
    `;
  }

  if (Array.isArray(body.variants)) {
    const cleanVariants = body.variants
      .map((v, idx) => ({
        label: String(v.label || "").trim().slice(0, 40),
        weightGrams:
          typeof v.weightGrams === "number" && v.weightGrams > 0
            ? Math.round(v.weightGrams)
            : null,
        priceInr: Math.max(0, Math.round(Number(v.priceInr || 0))),
        unitMode: v.unitMode === "piece" || v.unitMode === "pack" ? v.unitMode : "weight",
        inStock: v.inStock !== false,
        sortOrder: idx + 1,
      }))
      .filter((v) => v.label.length > 0 && v.priceInr >= 0)
      .slice(0, 12);

    await sql`DELETE FROM product_variants WHERE product_id = ${productId} AND shop_id = ${owner.shopId}`;
    for (const v of cleanVariants) {
      await sql`
        INSERT INTO product_variants (
          id, product_id, shop_id, label, weight_grams, price_inr, unit_mode, in_stock, sort_order, updated_at
        ) VALUES (
          ${`var_${crypto.randomUUID()}`}, ${productId}, ${owner.shopId},
          ${v.label}, ${v.weightGrams}, ${v.priceInr}, ${v.unitMode}, ${v.inStock}, ${v.sortOrder}, NOW()
        )
      `;
    }
  }

  if (Array.isArray(body.media)) {
    const cleanMedia = body.media
      .map((m, idx) => {
        const raw = String(m.imageUrl || "").trim();
        const url = raw.startsWith("/") ? raw : sanitizeHttpsUrl(raw);
        return url
          ? {
              imageUrl: url,
              altText: String(m.altText || product.name).trim().slice(0, 120),
              isPrimary: Boolean(m.isPrimary || idx === 0),
              sortOrder: idx + 1,
            }
          : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .slice(0, 8);

    await sql`DELETE FROM product_media WHERE product_id = ${productId} AND shop_id = ${owner.shopId}`;
    for (const m of cleanMedia) {
      await sql`
        INSERT INTO product_media (
          id, product_id, shop_id, image_url, alt_text, is_primary, sort_order
        ) VALUES (
          ${`pm_${crypto.randomUUID()}`}, ${productId}, ${owner.shopId},
          ${m.imageUrl}, ${m.altText}, ${m.isPrimary}, ${m.sortOrder}
        )
      `;
    }
  }

  if (Array.isArray(body.customisationOptions)) {
    const cleanOpts = body.customisationOptions
      .map((o, idx) => ({
        groupName: String(o.groupName || "Preferences").trim().slice(0, 48),
        optionLabel: String(o.optionLabel || "").trim().slice(0, 60),
        extraChargeInr: Math.max(0, Math.min(500, Math.round(Number(o.extraChargeInr || 0)))),
        isDefault: Boolean(o.isDefault),
        inStock: o.inStock !== false,
        sortOrder: idx + 1,
      }))
      .filter((o) => o.optionLabel.length > 0)
      .slice(0, 24);

    await sql`DELETE FROM product_customisation_options WHERE product_id = ${productId} AND shop_id = ${owner.shopId}`;
    for (const o of cleanOpts) {
      await sql`
        INSERT INTO product_customisation_options (
          id, product_id, shop_id, group_name, option_label, extra_charge_inr, is_default, in_stock, sort_order, updated_at
        ) VALUES (
          ${`opt_${crypto.randomUUID()}`}, ${productId}, ${owner.shopId},
          ${o.groupName}, ${o.optionLabel}, ${o.extraChargeInr}, ${o.isDefault}, ${o.inStock}, ${o.sortOrder}, NOW()
        )
      `;
    }
  }

  return NextResponse.json({ ok: true, productId });
}
