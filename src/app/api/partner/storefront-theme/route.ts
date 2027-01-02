import { NextResponse } from "next/server";
import { ensureCategoriesAndAdsSchema, getShopStorefrontTheme } from "@/lib/categories-db";
import { getAdminSql } from "@/lib/admin-db";
import { readMarketplace } from "@/lib/marketplace";
import { getAuthenticatedOwner } from "@/lib/owner-auth";
import { sanitizeHttpsUrl } from "@/lib/sanitize";
import { STORE_THEME_PRESETS, type StoreThemeSlug } from "@/lib/storefront-themes";

function cleanMediaUrl(raw?: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/")) return trimmed.slice(0, 300);
  const safe = sanitizeHttpsUrl(trimmed);
  return safe || null;
}

function sanitizeDraft(input: Record<string, unknown>) {
  const rawSlug = String(input.themeSlug || "multi_category").trim();
  const themeSlug: StoreThemeSlug =
    rawSlug in STORE_THEME_PRESETS ? (rawSlug as StoreThemeSlug) : "multi_category";
  const preset = STORE_THEME_PRESETS[themeSlug];
  const featured = Array.isArray(input.featuredProductIds)
    ? input.featuredProductIds.map(String).filter(Boolean).slice(0, 8)
    : [];
  return {
    themeSlug,
    primaryColor: preset.primaryColor,
    accentColor: preset.accentColor,
    logoUrl: cleanMediaUrl(input.logoUrl),
    heroImageUrl: cleanMediaUrl(input.heroImageUrl),
    heroHeadline: String(input.heroHeadline || "").trim().slice(0, 110) || null,
    heroSubtitle: String(input.heroSubtitle || "").trim().slice(0, 180) || null,
    announcementText: String(input.announcementText || "").trim().slice(0, 120) || null,
    featuredProductIds: featured,
  };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const shopId = String(url.searchParams.get("shopId") || "").trim();
  if (!shopId) {
    return NextResponse.json({ error: "shopId is required." }, { status: 400 });
  }

  const [state, theme] = await Promise.all([
    readMarketplace(),
    getShopStorefrontTheme(shopId),
  ]);
  const owner = await getAuthenticatedOwner(state);
  const isOwner = Boolean(owner && owner.shopId === shopId);

  if (!theme) {
    return NextResponse.json({ shopId, theme: null, isOwner });
  }

  return NextResponse.json({
    shopId,
    isOwner,
    theme: isOwner
      ? theme
      : theme.is_published
      ? {
          shop_id: theme.shop_id,
          theme_slug: theme.theme_slug,
          primary_color: theme.primary_color,
          accent_color: theme.accent_color,
          logo_url: theme.logo_url,
          hero_image_url: theme.hero_image_url,
          hero_headline: theme.hero_headline,
          hero_subtitle: theme.hero_subtitle,
          featured_product_ids: theme.featured_product_ids,
          announcement_text: theme.announcement_text,
          is_published: true,
        }
      : null,
  });
}

export async function POST(request: Request) {
  const state = await readMarketplace();
  const owner = await getAuthenticatedOwner(state);
  if (!owner) {
    return NextResponse.json({ error: "Partner authentication required." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    shopId?: string;
    action?: "save_draft" | "publish" | "discard";
    config?: Record<string, unknown>;
  };

  if (body.shopId && body.shopId !== owner.shopId) {
    return NextResponse.json(
      { error: "Forbidden: cannot customise another shop's storefront." },
      { status: 403 }
    );
  }

  const shopId = owner.shopId;
  const action = body.action || "save_draft";
  await ensureCategoriesAndAdsSchema();
  const sql = getAdminSql();

  if (action === "discard") {
    await sql`
      UPDATE shop_storefront_themes
      SET draft_config_json = NULL, updated_at = NOW()
      WHERE shop_id = ${shopId}
    `;
    return NextResponse.json({ ok: true, action: "discard" });
  }

  const draft = sanitizeDraft(body.config || {});

  if (action === "save_draft") {
    await sql`
      INSERT INTO shop_storefront_themes (
        shop_id, preset_key, theme_slug, primary_color, accent_color,
        draft_config_json, updated_at
      ) VALUES (
        ${shopId}, 'editorial_marine', ${draft.themeSlug}, ${draft.primaryColor},
        ${draft.accentColor}, ${JSON.stringify(draft)}::jsonb, NOW()
      )
      ON CONFLICT (shop_id) DO UPDATE SET
        draft_config_json = EXCLUDED.draft_config_json,
        updated_at = NOW()
    `;
    return NextResponse.json({ ok: true, action: "save_draft", draft });
  }

  if (action === "publish") {
    await sql`
      INSERT INTO shop_storefront_themes (
        shop_id, preset_key, theme_slug, primary_color, accent_color,
        logo_url, hero_image_url, hero_headline, hero_subtitle,
        featured_product_ids_json, announcement_text, draft_config_json,
        is_published, published_at, updated_at
      ) VALUES (
        ${shopId}, 'editorial_marine', ${draft.themeSlug}, ${draft.primaryColor},
        ${draft.accentColor}, ${draft.logoUrl}, ${draft.heroImageUrl},
        ${draft.heroHeadline}, ${draft.heroSubtitle},
        ${JSON.stringify(draft.featuredProductIds)}::jsonb,
        ${draft.announcementText}, NULL, TRUE, NOW(), NOW()
      )
      ON CONFLICT (shop_id) DO UPDATE SET
        theme_slug = EXCLUDED.theme_slug,
        primary_color = EXCLUDED.primary_color,
        accent_color = EXCLUDED.accent_color,
        logo_url = EXCLUDED.logo_url,
        hero_image_url = EXCLUDED.hero_image_url,
        hero_headline = EXCLUDED.hero_headline,
        hero_subtitle = EXCLUDED.hero_subtitle,
        featured_product_ids_json = EXCLUDED.featured_product_ids_json,
        announcement_text = EXCLUDED.announcement_text,
        draft_config_json = NULL,
        is_published = TRUE,
        published_at = NOW(),
        updated_at = NOW()
    `;
    return NextResponse.json({ ok: true, action: "publish", published: draft });
  }

  return NextResponse.json({ error: "Invalid action." }, { status: 400 });
}
