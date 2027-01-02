import crypto from "node:crypto";
import { ensureAdminSchema, getAdminSql } from "@/lib/admin-db";
import type { ItemCategory } from "@/lib/marketplace-types";

export interface MarketplaceCategoryRow {
  slug: string;
  item_category: ItemCategory | string;
  name_en: string;
  name_ta: string;
  emoji: string;
  tagline_en: string;
  tagline_ta: string;
  description_en?: string | null;
  description_ta?: string | null;
  image_url: string;
  hero_banner_url?: string | null;
  theme_preset?: string | null;
  accent_color: string;
  subcategories: string[];
  default_cuts: string[];
  prep_options?: string[];
  unit_modes?: string[];
  seo_title?: string | null;
  seo_description?: string | null;
  allowed_cities: string[];
  sort_order: number;
  enabled_global: boolean;
  show_on_home?: boolean;
  is_custom?: boolean;
  requires_compliance_approval: boolean;
  compliance_note: string | null;
}

export interface MarketplaceSubcategoryRow {
  id: string;
  category_slug: string;
  slug: string;
  name_en: string;
  name_ta: string;
  image_url: string | null;
  description: string | null;
  sort_order: number;
  enabled: boolean;
}

export interface ShopEnabledCategoryRow {
  shop_id: string;
  category_slug: string;
  enabled: boolean;
  updated_at: string;
}

export interface ShopStorefrontThemeRow {
  shop_id: string;
  preset_key: "editorial_marine" | "butcher_crimson" | "farm_warm" | "minimal_ivory";
  theme_slug?: string | null;
  primary_color: string;
  accent_color: string;
  logo_url?: string | null;
  hero_image_url: string | null;
  hero_headline: string | null;
  hero_subtitle: string | null;
  featured_product_ids: string[];
  announcement_text: string | null;
  draft_config?: Record<string, unknown> | null;
  is_published?: boolean;
  published_at?: string | null;
  updated_at: string;
}

export interface ShopCategoryApprovalRow {
  id: string;
  shop_id: string;
  item_category: ItemCategory;
  status: "pending_review" | "approved" | "rejected";
  compliance_doc_url: string | null;
  compliance_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export type AdFundingSource = "partner_funded" | "platform_funded";
export type AdPlacement =
  | "homepage_banner"
  | "featured_shop"
  | "sponsored_product"
  | "category_banner"
  | "shop_banner"
  | "offer_strip";

export interface ShopAdRow {
  id: string;
  shop_id: string;
  shop_name: string;
  title: string;
  subtitle: string;
  banner_image: string | null;
  placement: AdPlacement;
  target_category: string | null;
  target_product_id: string | null;
  target_area?: string | null;
  cta_label: string;
  coupon_code: string | null;
  price_inr: number;
  budget_inr?: number;
  priority?: number;
  funding_source?: AdFundingSource;
  template_key?: string | null;
  campaign_type?: string | null;
  discount_text?: string | null;
  is_active?: boolean;
  approved_by?: string | null;
  approved_at?: string | null;
  status: "pending" | "active" | "paused" | "rejected" | "expired";
  starts_at: string;
  ends_at: string;
  admin_note: string | null;
  created_at: string;
}

export interface ShopAdMetricsRow {
  ad_id: string;
  impressions: number;
  clicks: number;
  product_views: number;
  cart_adds: number;
  orders_attributed: number;
  revenue_attributed_inr: number;
  ctr_pct: number;
}

export interface ShopAdWithMetricsRow extends ShopAdRow {
  metrics: ShopAdMetricsRow;
}

export const DEFAULT_MARKETPLACE_CATEGORIES: MarketplaceCategoryRow[] = [
  {
    slug: "fish",
    item_category: "fish",
    name_en: "Fish & Seafood",
    name_ta: "மீன் & கடல் உணவு",
    emoji: "🐟",
    tagline_en: "Freshwater fish, sea fish, prawns, crabs, lobsters, squid & shellfish",
    tagline_ta: "ஆற்று மீன், கடல் மீன், இறால், நண்டு & கணவாய்",
    image_url: "/images/seer-fish.webp",
    accent_color: "#0284C7",
    subcategories: ["Freshwater fish", "Seawater fish", "Prawns", "Crabs", "Lobsters", "Squid", "Shellfish"],
    default_cuts: ["Whole fish", "Cleaned fish", "Head removed", "Curry cut", "Fry slices", "Fillet"],
    allowed_cities: ["coimbatore"],
    sort_order: 1,
    enabled_global: true,
    requires_compliance_approval: false,
    compliance_note: null,
  },
  {
    slug: "chicken",
    item_category: "chicken",
    name_en: "Chicken",
    name_ta: "சிக்கன் & நாட்டுக்கோழி",
    emoji: "🍗",
    tagline_en: "Broiler, Naatu Kozhi, skinless, whole, breast, legs, wings & boneless",
    tagline_ta: "பிராய்லர், நாட்டுக்கோழி, போன்லெஸ் & லெக் பீஸ்",
    image_url: "/images/cat-chicken.webp",
    accent_color: "#D97706",
    subcategories: [
      "Broiler chicken",
      "Country chicken / Nattu Kozhi",
      "Skinless chicken",
      "Whole chicken",
      "Chicken breast",
      "Chicken legs",
      "Wings",
      "Curry cut",
      "Boneless chicken",
    ],
    default_cuts: ["Whole chicken", "Curry cut", "Boneless", "Skinless", "Breast pieces", "Biryani cut", "Drumsticks"],
    allowed_cities: ["coimbatore"],
    sort_order: 2,
    enabled_global: true,
    requires_compliance_approval: false,
    compliance_note: null,
  },
  {
    slug: "mutton",
    item_category: "mutton",
    name_en: "Goat & Mutton",
    name_ta: "ஆட்டுக்கறி / மட்டன்",
    emoji: "🥩",
    tagline_en: "Goat meat, mutton, boneless, chops, liver, brain & soup bones",
    tagline_ta: "ஆட்டுக்கறி, போன்லெஸ், சாப்ஸ், ஈரல் & சூப் எலும்பு",
    image_url: "/images/cat-mutton.webp",
    accent_color: "#BE123C",
    subcategories: ["Goat meat", "Mutton", "Boneless mutton", "Mutton chops", "Liver", "Brain", "Intestines"],
    default_cuts: ["Bone-in", "Boneless", "Curry cut", "Chops", "Keema / Mince", "Soup bones / Nalli"],
    allowed_cities: ["coimbatore"],
    sort_order: 3,
    enabled_global: true,
    requires_compliance_approval: false,
    compliance_note: null,
  },
  {
    slug: "pork",
    item_category: "pork",
    name_en: "Pork",
    name_ta: "பன்றி இறைச்சி",
    emoji: "🥓",
    tagline_en: "Fresh pork, boneless, pork ribs, pork chops & pork belly",
    tagline_ta: "புதிய பன்றி இறைச்சி, போன்லெஸ், ரிப்ஸ் & சாப்ஸ்",
    image_url: "/images/cat-pork.webp",
    accent_color: "#9F1239",
    subcategories: ["Fresh pork", "Boneless pork", "Pork ribs", "Pork chops", "Pork belly"],
    default_cuts: ["Bone-in", "Boneless", "Belly", "Ribs", "Chops", "Curry cut"],
    allowed_cities: ["coimbatore"],
    sort_order: 4,
    enabled_global: true,
    requires_compliance_approval: false,
    compliance_note: "FSSAI & chilled hygiene handling required.",
  },
  {
    slug: "pigeon",
    item_category: "pigeon",
    name_en: "Pigeon",
    name_ta: "புறா இறைச்சி",
    emoji: "🕊️",
    tagline_en: "Whole & cleaned pigeon — restricted until admin & legal approval",
    tagline_ta: "சட்டப்பூர்வ அனுமதி பெற்ற கடைகளில் மட்டும்",
    image_url: "/images/cat-pigeon.webp",
    accent_color: "#475569",
    subcategories: ["Whole pigeon", "Cleaned pigeon"],
    default_cuts: ["Whole cleaned", "Curry cut"],
    allowed_cities: ["coimbatore"],
    sort_order: 5,
    // Regulated category: strictly OFF by default until admin verifies & enables!
    enabled_global: false,
    requires_compliance_approval: true,
    compliance_note:
      "Restricted category: requires explicit administrator approval and local legal/FSSAI verification before enabling or listing.",
  },
  {
    slug: "duck",
    item_category: "duck",
    name_en: "Duck",
    name_ta: "வாத்து இறைச்சி",
    emoji: "🦆",
    tagline_en: "Whole farm duck & tender duck meat cuts",
    tagline_ta: "முழு வாத்து & சுவையான வாத்து கறி துண்டுகள்",
    image_url: "/images/cat-duck.webp",
    accent_color: "#0F766E",
    subcategories: ["Whole duck", "Duck meat cuts"],
    default_cuts: ["Whole cleaned", "Curry cut", "Skin-on cuts", "Skinless cuts"],
    allowed_cities: ["coimbatore"],
    sort_order: 6,
    enabled_global: true,
    requires_compliance_approval: false,
    compliance_note: null,
  },
  {
    slug: "quail",
    item_category: "quail",
    name_en: "Quail (Kaadai)",
    name_ta: "காடை இறைச்சி",
    emoji: "🐦",
    tagline_en: "Whole quail, cleaned quail & speckled quail eggs",
    tagline_ta: "முழு காடை, சுத்தம் செய்த காடை & காடை முட்டை",
    image_url: "/images/cat-quail.webp",
    accent_color: "#7C3AED",
    subcategories: ["Whole quail", "Cleaned quail", "Quail eggs"],
    default_cuts: ["Whole cleaned", "Split fry cut", "Curry cut"],
    allowed_cities: ["coimbatore"],
    sort_order: 7,
    enabled_global: true,
    requires_compliance_approval: false,
    compliance_note: null,
  },
  {
    slug: "turkey",
    item_category: "turkey",
    name_en: "Turkey",
    name_ta: "வான்கோழி இறைச்சி",
    emoji: "🦃",
    tagline_en: "Whole lean turkey & custom turkey meat cuts",
    tagline_ta: "வான்கோழி முழுது & துண்டு கறி",
    image_url: "/images/cat-turkey.webp",
    accent_color: "#B45309",
    subcategories: ["Whole turkey", "Turkey meat cuts"],
    default_cuts: ["Curry cut", "Boneless breast", "Drumsticks", "Whole cleaned"],
    allowed_cities: ["coimbatore"],
    sort_order: 8,
    enabled_global: true,
    requires_compliance_approval: false,
    compliance_note: null,
  },
  {
    slug: "eggs",
    item_category: "eggs_marinades",
    name_en: "Eggs & More",
    name_ta: "முட்டை & மசாலா",
    emoji: "🥚",
    tagline_en: "Country chicken eggs, regular eggs, duck eggs, quail eggs & marinades",
    tagline_ta: "நாட்டுக்கோழி, வெள்ளை, வாத்து & காடை முட்டைகள்",
    image_url: "/images/cat-eggs.webp",
    accent_color: "#15803D",
    subcategories: ["Country chicken eggs", "Regular chicken eggs", "Duck eggs", "Quail eggs", "Marinades"],
    default_cuts: ["6 pcs", "12 pcs", "30 pcs", "Standard Pack", "Ready to Fry"],
    allowed_cities: ["coimbatore"],
    sort_order: 9,
    enabled_global: true,
    requires_compliance_approval: false,
    compliance_note: null,
  },
];

let catsInitialized = false;
let catsPromise: Promise<void> | null = null;

export async function ensureCategoriesAndAdsSchema(): Promise<void> {
  if (catsInitialized) return;
  if (catsPromise) return catsPromise;

  catsPromise = (async () => {
    const sql = getAdminSql();
    try {
      const probe = await sql`
        SELECT
          (to_regclass('public.shop_advertisements') IS NOT NULL) AS has_ads,
          (to_regclass('public.shop_category_approvals') IS NOT NULL) AS has_appr,
          (to_regclass('public.shop_storefront_themes') IS NOT NULL) AS has_themes,
          (to_regclass('public.shop_ad_metrics') IS NOT NULL) AS has_metrics,
          (to_regclass('public.marketplace_subcategories') IS NOT NULL) AS has_subcats,
          (to_regclass('public.shop_enabled_categories') IS NOT NULL) AS has_shop_cats,
          EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'shop_storefront_themes'
              AND column_name = 'draft_config_json'
          ) AS has_draft_col,
          (to_regclass('public.shop_ad_events') IS NOT NULL) AS has_ad_events,
          EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'shop_advertisements'
              AND column_name = 'funding_source'
          ) AS has_ad_funding_col,
          (to_regclass('public.shop_collections') IS NOT NULL) AS has_shop_collections,
          (SELECT COUNT(*)::int FROM marketplace_categories) AS cat_cnt
      `;
      const r = probe[0] as
        | {
            has_ads?: boolean;
            has_appr?: boolean;
            has_themes?: boolean;
            has_metrics?: boolean;
            has_subcats?: boolean;
            has_shop_cats?: boolean;
            has_draft_col?: boolean;
            has_ad_events?: boolean;
            has_ad_funding_col?: boolean;
            has_shop_collections?: boolean;
            cat_cnt?: number;
          }
        | undefined;
      if (
        r?.has_ads &&
        r?.has_appr &&
        r?.has_themes &&
        r?.has_metrics &&
        r?.has_subcats &&
        r?.has_shop_cats &&
        r?.has_draft_col &&
        r?.has_ad_events &&
        r?.has_ad_funding_col &&
        r?.has_shop_collections &&
        Number(r.cat_cnt || 0) >= DEFAULT_MARKETPLACE_CATEGORIES.length
      ) {
        catsInitialized = true;
        return;
      }
    } catch {
      // Fresh DB — run DDL below
    }

    await ensureAdminSchema();
    await sql`
      CREATE TABLE IF NOT EXISTS marketplace_categories (
        slug TEXT PRIMARY KEY,
        item_category TEXT NOT NULL UNIQUE,
        name_en TEXT NOT NULL,
        name_ta TEXT NOT NULL,
        emoji TEXT NOT NULL DEFAULT '🍽️',
        tagline_en TEXT NOT NULL DEFAULT '',
        tagline_ta TEXT NOT NULL DEFAULT '',
        image_url TEXT NOT NULL,
        accent_color TEXT NOT NULL DEFAULT '#0EA5E9',
        subcategories_json JSONB NOT NULL DEFAULT '[]'::jsonb,
        default_cuts_json JSONB NOT NULL DEFAULT '[]'::jsonb,
        allowed_cities_json JSONB NOT NULL DEFAULT '["coimbatore"]'::jsonb,
        sort_order INT NOT NULL DEFAULT 100,
        enabled_global BOOLEAN NOT NULL DEFAULT TRUE,
        requires_compliance_approval BOOLEAN NOT NULL DEFAULT FALSE,
        compliance_note TEXT,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_by TEXT
      )
    `;

    const seedRows = DEFAULT_MARKETPLACE_CATEGORIES.map((c) => ({
      slug: c.slug,
      item_category: c.item_category,
      name_en: c.name_en,
      name_ta: c.name_ta,
      emoji: c.emoji,
      tagline_en: c.tagline_en,
      tagline_ta: c.tagline_ta,
      image_url: c.image_url,
      accent_color: c.accent_color,
      subcategories_json: c.subcategories,
      default_cuts_json: c.default_cuts,
      allowed_cities_json: c.allowed_cities,
      sort_order: c.sort_order,
      enabled_global: c.enabled_global,
      requires_compliance_approval: c.requires_compliance_approval,
      compliance_note: c.compliance_note,
    }));

    await sql`
      INSERT INTO marketplace_categories (
        slug, item_category, name_en, name_ta, emoji, tagline_en, tagline_ta,
        image_url, accent_color, subcategories_json, default_cuts_json,
        allowed_cities_json, sort_order, enabled_global, requires_compliance_approval, compliance_note
      )
      SELECT
        slug, item_category, name_en, name_ta, emoji, tagline_en, tagline_ta,
        image_url, accent_color, subcategories_json, default_cuts_json,
        allowed_cities_json, sort_order, enabled_global, requires_compliance_approval, compliance_note
      FROM jsonb_to_recordset(${JSON.stringify(seedRows)}::jsonb)
        AS x(
          slug TEXT,
          item_category TEXT,
          name_en TEXT,
          name_ta TEXT,
          emoji TEXT,
          tagline_en TEXT,
          tagline_ta TEXT,
          image_url TEXT,
          accent_color TEXT,
          subcategories_json JSONB,
          default_cuts_json JSONB,
          allowed_cities_json JSONB,
          sort_order INT,
          enabled_global BOOLEAN,
          requires_compliance_approval BOOLEAN,
          compliance_note TEXT
        )
      ON CONFLICT (slug) DO NOTHING
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS shop_category_approvals (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL,
        item_category TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review','approved','rejected')),
        compliance_doc_url TEXT,
        compliance_note TEXT,
        reviewed_by TEXT,
        reviewed_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (shop_id, item_category)
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_shop_cat_appr_status ON shop_category_approvals (status, item_category)`;

    await sql`
      CREATE TABLE IF NOT EXISTS shop_advertisements (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL,
        shop_name TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL,
        subtitle TEXT NOT NULL DEFAULT '',
        banner_image TEXT,
        placement TEXT NOT NULL DEFAULT 'featured_shop'
          CHECK (placement IN ('homepage_banner','featured_shop','sponsored_product','category_banner')),
        target_category TEXT,
        target_product_id TEXT,
        cta_label TEXT NOT NULL DEFAULT 'Shop Now',
        coupon_code TEXT,
        price_inr DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (price_inr >= 0),
        status TEXT NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending','active','paused','rejected','expired')),
        starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        ends_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
        admin_note TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_shop_ads_active ON shop_advertisements (status, placement, ends_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_shop_ads_shop ON shop_advertisements (shop_id, created_at DESC)`;

    // Phase 2 additive columns for unlimited custom DB categories
    await sql`ALTER TABLE marketplace_categories ADD COLUMN IF NOT EXISTS description_en TEXT`;
    await sql`ALTER TABLE marketplace_categories ADD COLUMN IF NOT EXISTS description_ta TEXT`;
    await sql`ALTER TABLE marketplace_categories ADD COLUMN IF NOT EXISTS unit_modes_json JSONB NOT NULL DEFAULT '["weight"]'::jsonb`;
    await sql`ALTER TABLE marketplace_categories ADD COLUMN IF NOT EXISTS prep_options_json JSONB NOT NULL DEFAULT '[]'::jsonb`;
    await sql`ALTER TABLE marketplace_categories ADD COLUMN IF NOT EXISTS seo_title TEXT`;
    await sql`ALTER TABLE marketplace_categories ADD COLUMN IF NOT EXISTS seo_description TEXT`;
    await sql`ALTER TABLE marketplace_categories ADD COLUMN IF NOT EXISTS hero_banner_url TEXT`;
    await sql`ALTER TABLE marketplace_categories ADD COLUMN IF NOT EXISTS theme_preset TEXT DEFAULT 'marine'`;
    await sql`ALTER TABLE marketplace_categories ADD COLUMN IF NOT EXISTS show_on_home BOOLEAN NOT NULL DEFAULT TRUE`;
    await sql`ALTER TABLE marketplace_categories ADD COLUMN IF NOT EXISTS is_custom BOOLEAN NOT NULL DEFAULT FALSE`;
    await sql`ALTER TABLE marketplace_categories ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ`;

    // Phase 1 relational subcategories (unlimited per category, FK cascade)
    await sql`
      CREATE TABLE IF NOT EXISTS marketplace_subcategories (
        id TEXT PRIMARY KEY,
        category_slug TEXT NOT NULL REFERENCES marketplace_categories(slug) ON DELETE CASCADE,
        slug TEXT NOT NULL,
        name_en TEXT NOT NULL,
        name_ta TEXT NOT NULL DEFAULT '',
        image_url TEXT,
        description TEXT,
        sort_order INT NOT NULL DEFAULT 50,
        enabled BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (category_slug, slug)
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_subcats_cat_sort ON marketplace_subcategories (category_slug, enabled, sort_order ASC)`;

    // Seed built-in subcategories idempotently from DEFAULT_MARKETPLACE_CATEGORIES
    const subSeed: Array<{
      id: string;
      category_slug: string;
      slug: string;
      name_en: string;
      name_ta: string;
      image_url: string;
      description: string;
      sort_order: number;
    }> = [];
    for (const c of DEFAULT_MARKETPLACE_CATEGORIES) {
      c.subcategories.forEach((subName, idx) => {
        const sSlug = subName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
        if (!sSlug) return;
        subSeed.push({
          id: `sub_${c.slug}_${sSlug}`,
          category_slug: c.slug,
          slug: sSlug,
          name_en: subName,
          name_ta: subName,
          image_url: c.image_url,
          description: `${subName} under ${c.name_en}`,
          sort_order: idx + 1,
        });
      });
    }
    if (subSeed.length > 0) {
      await sql`
        INSERT INTO marketplace_subcategories (
          id, category_slug, slug, name_en, name_ta, image_url, description, sort_order, enabled
        )
        SELECT id, category_slug, slug, name_en, name_ta, image_url, description, sort_order, TRUE
        FROM jsonb_to_recordset(${JSON.stringify(subSeed)}::jsonb)
          AS x(
            id TEXT,
            category_slug TEXT,
            slug TEXT,
            name_en TEXT,
            name_ta TEXT,
            image_url TEXT,
            description TEXT,
            sort_order INT
          )
        ON CONFLICT (category_slug, slug) DO NOTHING
      `;
    }

    // Phase 1 relational shop-to-category assignment (multi-category shops)
    await sql`
      CREATE TABLE IF NOT EXISTS shop_enabled_categories (
        shop_id TEXT NOT NULL,
        category_slug TEXT NOT NULL REFERENCES marketplace_categories(slug) ON DELETE CASCADE,
        enabled BOOLEAN NOT NULL DEFAULT TRUE,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (shop_id, category_slug)
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_shop_enabled_cats_slug ON shop_enabled_categories (category_slug, enabled)`;

    // Phase 5 foundation: per-shop branded storefront theme storage
    await sql`
      CREATE TABLE IF NOT EXISTS shop_storefront_themes (
        shop_id TEXT PRIMARY KEY,
        preset_key TEXT NOT NULL DEFAULT 'editorial_marine'
          CHECK (preset_key IN ('editorial_marine','butcher_crimson','farm_warm','minimal_ivory')),
        primary_color TEXT NOT NULL DEFAULT '#102B2E',
        accent_color TEXT NOT NULL DEFAULT '#205651',
        hero_image_url TEXT,
        hero_headline TEXT,
        hero_subtitle TEXT,
        featured_product_ids_json JSONB NOT NULL DEFAULT '[]'::jsonb,
        announcement_text TEXT,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    // Phase 4 additive columns (safe draft/publish workflow + logo + 5-preset slug)
    await sql`ALTER TABLE shop_storefront_themes ADD COLUMN IF NOT EXISTS theme_slug TEXT NOT NULL DEFAULT 'multi_category'`;
    await sql`ALTER TABLE shop_storefront_themes ADD COLUMN IF NOT EXISTS logo_url TEXT`;
    await sql`ALTER TABLE shop_storefront_themes ADD COLUMN IF NOT EXISTS draft_config_json JSONB`;
    await sql`ALTER TABLE shop_storefront_themes ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT FALSE`;
    await sql`ALTER TABLE shop_storefront_themes ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ`;

    // Phase 6 foundation: real SQL advertisement performance counters (zero fake metrics)
    await sql`
      CREATE TABLE IF NOT EXISTS shop_ad_metrics (
        ad_id TEXT PRIMARY KEY,
        impressions BIGINT NOT NULL DEFAULT 0,
        clicks BIGINT NOT NULL DEFAULT 0,
        orders_attributed BIGINT NOT NULL DEFAULT 0,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    // Phase 5 additive extensions on shop_advertisements (funding separation, scheduling, targeting, priority)
    await sql`ALTER TABLE shop_advertisements ADD COLUMN IF NOT EXISTS funding_source TEXT NOT NULL DEFAULT 'partner_funded'`;
    await sql`ALTER TABLE shop_advertisements ADD COLUMN IF NOT EXISTS template_key TEXT`;
    await sql`ALTER TABLE shop_advertisements ADD COLUMN IF NOT EXISTS priority INT NOT NULL DEFAULT 10`;
    await sql`ALTER TABLE shop_advertisements ADD COLUMN IF NOT EXISTS budget_inr DOUBLE PRECISION NOT NULL DEFAULT 0`;
    await sql`ALTER TABLE shop_advertisements ADD COLUMN IF NOT EXISTS target_area TEXT`;
    await sql`ALTER TABLE shop_advertisements ADD COLUMN IF NOT EXISTS campaign_type TEXT`;
    await sql`ALTER TABLE shop_advertisements ADD COLUMN IF NOT EXISTS discount_text TEXT`;
    await sql`ALTER TABLE shop_advertisements ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE`;
    await sql`ALTER TABLE shop_advertisements ADD COLUMN IF NOT EXISTS approved_by TEXT`;
    await sql`ALTER TABLE shop_advertisements ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ`;
    await sql`ALTER TABLE shop_advertisements DROP CONSTRAINT IF EXISTS shop_advertisements_placement_check`;
    await sql`
      ALTER TABLE shop_advertisements
      ADD CONSTRAINT shop_advertisements_placement_check
      CHECK (placement IN ('homepage_banner','featured_shop','sponsored_product','category_banner','shop_banner','offer_strip'))
    `;

    // Phase 5 additive metrics columns
    await sql`ALTER TABLE shop_ad_metrics ADD COLUMN IF NOT EXISTS product_views BIGINT NOT NULL DEFAULT 0`;
    await sql`ALTER TABLE shop_ad_metrics ADD COLUMN IF NOT EXISTS cart_adds BIGINT NOT NULL DEFAULT 0`;
    await sql`ALTER TABLE shop_ad_metrics ADD COLUMN IF NOT EXISTS revenue_attributed_inr DOUBLE PRECISION NOT NULL DEFAULT 0`;

    // Phase 5 deduplicated advertisement analytics event log
    await sql`
      CREATE TABLE IF NOT EXISTS shop_ad_events (
        event_key TEXT PRIMARY KEY,
        ad_id TEXT NOT NULL,
        shop_id TEXT,
        target_category TEXT,
        metric TEXT NOT NULL CHECK (metric IN ('impression','click','product_view','cart_add','order_attributed')),
        order_id TEXT,
        revenue_inr DOUBLE PRECISION NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_shop_ad_events_ad_metric ON shop_ad_events (ad_id, metric, created_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_shop_ad_events_shop_time ON shop_ad_events (shop_id, created_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_shop_ad_events_time ON shop_ad_events (created_at DESC)`;

    // Phase 6: Partner-managed shop-specific product collections
    await sql`
      CREATE TABLE IF NOT EXISTS shop_collections (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL,
        title TEXT NOT NULL,
        slug TEXT NOT NULL,
        description TEXT,
        image_url TEXT,
        product_ids_json JSONB NOT NULL DEFAULT '[]'::jsonb,
        featured BOOLEAN NOT NULL DEFAULT TRUE,
        sort_order INT NOT NULL DEFAULT 10,
        enabled BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (shop_id, slug)
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_shop_collections_shop ON shop_collections (shop_id, enabled, sort_order ASC)`;

    catsInitialized = true;
  })().catch((err) => {
    catsPromise = null;
    throw err;
  });

  return catsPromise;
}

function mapCategoryRow(r: Record<string, unknown>): MarketplaceCategoryRow {
  return {
    slug: String(r.slug),
    item_category: String(r.item_category),
    name_en: String(r.name_en),
    name_ta: String(r.name_ta),
    emoji: String(r.emoji || "🍽️"),
    tagline_en: String(r.tagline_en || ""),
    tagline_ta: String(r.tagline_ta || ""),
    description_en: r.description_en ? String(r.description_en) : null,
    description_ta: r.description_ta ? String(r.description_ta) : null,
    image_url: String(r.image_url),
    hero_banner_url: r.hero_banner_url ? String(r.hero_banner_url) : null,
    theme_preset: r.theme_preset ? String(r.theme_preset) : "marine",
    accent_color: String(r.accent_color || "#205651"),
    subcategories: Array.isArray(r.subcategories_json) ? (r.subcategories_json as string[]) : [],
    default_cuts: Array.isArray(r.default_cuts_json) ? (r.default_cuts_json as string[]) : [],
    prep_options: Array.isArray(r.prep_options_json) ? (r.prep_options_json as string[]) : [],
    unit_modes: Array.isArray(r.unit_modes_json) ? (r.unit_modes_json as string[]) : ["weight"],
    seo_title: r.seo_title ? String(r.seo_title) : null,
    seo_description: r.seo_description ? String(r.seo_description) : null,
    allowed_cities: Array.isArray(r.allowed_cities_json) ? (r.allowed_cities_json as string[]) : ["coimbatore"],
    sort_order: Number(r.sort_order || 100),
    enabled_global: Boolean(r.enabled_global),
    show_on_home: r.show_on_home !== false,
    is_custom: Boolean(r.is_custom),
    requires_compliance_approval: Boolean(r.requires_compliance_approval),
    compliance_note: r.compliance_note ? String(r.compliance_note) : null,
  };
}

export async function listMarketplaceCategories(opts?: {
  includeDisabled?: boolean;
  city?: string;
}): Promise<MarketplaceCategoryRow[]> {
  try {
    await ensureCategoriesAndAdsSchema();
    const sql = getAdminSql();
    const rows = await sql`
      SELECT * FROM marketplace_categories
      WHERE deleted_at IS NULL
      ORDER BY sort_order ASC, name_en ASC
    `;
    const all = rows.map((r) => mapCategoryRow(r as Record<string, unknown>));
    const city = (opts?.city || "coimbatore").trim().toLowerCase();
    return all.filter((c) => {
      if (!opts?.includeDisabled && !c.enabled_global) return false;
      if (!opts?.includeDisabled && city && c.allowed_cities.length > 0) {
        return c.allowed_cities.some((ac) => ac.toLowerCase() === city);
      }
      return true;
    });
  } catch {
    const city = (opts?.city || "coimbatore").trim().toLowerCase();
    return DEFAULT_MARKETPLACE_CATEGORIES.filter((c) => {
      if (!opts?.includeDisabled && !c.enabled_global) return false;
      if (!opts?.includeDisabled && city) return c.allowed_cities.includes(city);
      return true;
    });
  }
}

export async function createMarketplaceCategory(input: {
  slug: string;
  name_en: string;
  name_ta: string;
  emoji?: string;
  tagline_en?: string;
  tagline_ta?: string;
  description_en?: string;
  image_url?: string;
  accent_color?: string;
  subcategories?: string[];
  default_cuts?: string[];
  prep_options?: string[];
  unit_modes?: string[];
  allowed_cities?: string[];
  sort_order?: number;
  enabled_global?: boolean;
  requires_compliance_approval?: boolean;
  compliance_note?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  updated_by: string;
}): Promise<MarketplaceCategoryRow> {
  await ensureCategoriesAndAdsSchema();
  const sql = getAdminSql();
  const cleanSlug = input.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
  if (!cleanSlug || cleanSlug.length < 2 || cleanSlug.length > 40) {
    throw new Error("Category slug must be 2–40 lowercase letters, numbers, or hyphens.");
  }
  const itemCategory = cleanSlug.replace(/-/g, "_");
  const safeAccent = /^#[0-9A-Fa-f]{6}$/.test(input.accent_color || "")
    ? String(input.accent_color)
    : "#205651";
  const safeImg =
    input.image_url && (input.image_url.startsWith("/") || input.image_url.startsWith("https://"))
      ? input.image_url.trim()
      : "/images/counter-display.webp";
  const cities = (input.allowed_cities && input.allowed_cities.length > 0
    ? input.allowed_cities
    : ["coimbatore"]
  )
    .map((c) => c.trim().toLowerCase())
    .filter((c) => /^[a-z0-9-]{2,40}$/.test(c));

  const rows = await sql`
    INSERT INTO marketplace_categories (
      slug, item_category, name_en, name_ta, emoji, tagline_en, tagline_ta,
      description_en, image_url, accent_color, subcategories_json, default_cuts_json,
      prep_options_json, unit_modes_json, allowed_cities_json, sort_order,
      enabled_global, show_on_home, is_custom, requires_compliance_approval,
      compliance_note, seo_title, seo_description, updated_at, updated_by, deleted_at
    ) VALUES (
      ${cleanSlug}, ${itemCategory}, ${input.name_en.trim().slice(0, 60)},
      ${(input.name_ta || input.name_en).trim().slice(0, 80)},
      ${(input.emoji || "🍽️").trim().slice(0, 8)},
      ${(input.tagline_en || "").trim().slice(0, 160)},
      ${(input.tagline_ta || "").trim().slice(0, 180)},
      ${(input.description_en || "").trim().slice(0, 500) || null},
      ${safeImg}, ${safeAccent},
      ${JSON.stringify(input.subcategories || [])}::jsonb,
      ${JSON.stringify(input.default_cuts || [])}::jsonb,
      ${JSON.stringify(input.prep_options || [])}::jsonb,
      ${JSON.stringify(input.unit_modes && input.unit_modes.length ? input.unit_modes : ["weight"])}::jsonb,
      ${JSON.stringify(cities.length ? cities : ["coimbatore"])}::jsonb,
      ${Math.max(1, Math.min(999, Math.round(Number(input.sort_order ?? 50))))},
      ${input.enabled_global !== false}, TRUE, TRUE,
      ${Boolean(input.requires_compliance_approval)},
      ${input.compliance_note || null},
      ${input.seo_title || null},
      ${input.seo_description || null},
      NOW(), ${input.updated_by}, NULL
    )
    ON CONFLICT (slug) DO UPDATE SET
      name_en = EXCLUDED.name_en,
      name_ta = EXCLUDED.name_ta,
      emoji = EXCLUDED.emoji,
      tagline_en = EXCLUDED.tagline_en,
      tagline_ta = EXCLUDED.tagline_ta,
      description_en = EXCLUDED.description_en,
      image_url = EXCLUDED.image_url,
      accent_color = EXCLUDED.accent_color,
      subcategories_json = EXCLUDED.subcategories_json,
      default_cuts_json = EXCLUDED.default_cuts_json,
      prep_options_json = EXCLUDED.prep_options_json,
      unit_modes_json = EXCLUDED.unit_modes_json,
      allowed_cities_json = EXCLUDED.allowed_cities_json,
      sort_order = EXCLUDED.sort_order,
      enabled_global = EXCLUDED.enabled_global,
      requires_compliance_approval = EXCLUDED.requires_compliance_approval,
      compliance_note = EXCLUDED.compliance_note,
      seo_title = EXCLUDED.seo_title,
      seo_description = EXCLUDED.seo_description,
      deleted_at = NULL,
      updated_at = NOW(),
      updated_by = EXCLUDED.updated_by
    RETURNING *
  `;
  return mapCategoryRow(rows[0] as Record<string, unknown>);
}

export async function softDeleteMarketplaceCategory(slug: string, updatedBy: string): Promise<boolean> {
  await ensureCategoriesAndAdsSchema();
  if (slug === "fish") return false;
  const sql = getAdminSql();
  const rows = await sql`
    UPDATE marketplace_categories
    SET enabled_global = FALSE, deleted_at = NOW(), updated_at = NOW(), updated_by = ${updatedBy}
    WHERE slug = ${slug} AND is_custom = TRUE
    RETURNING slug
  `;
  return rows.length > 0;
}

export async function recordAdMetric(
  adId: string,
  metric: "impression" | "click" | "product_view" | "cart_add" | "order_attributed",
  opts?: {
    eventKey?: string;
    shopId?: string | null;
    targetCategory?: string | null;
    orderId?: string | null;
    revenueInr?: number;
  }
): Promise<boolean> {
  await ensureCategoriesAndAdsSchema();
  const sql = getAdminSql();
  const cleanId = adId.trim().slice(0, 80);
  if (!cleanId) return false;
  const revenueInr = Math.max(0, Number(opts?.revenueInr || 0));

  // If an idempotent dedup key is provided, insert once and skip duplicate counters
  if (opts?.eventKey) {
    const inserted = await sql`
      INSERT INTO shop_ad_events (
        event_key, ad_id, shop_id, target_category, metric, order_id, revenue_inr
      ) VALUES (
        ${opts.eventKey.slice(0, 128)}, ${cleanId}, ${opts.shopId || null},
        ${opts.targetCategory || null}, ${metric}, ${opts.orderId || null}, ${revenueInr}
      )
      ON CONFLICT (event_key) DO NOTHING
      RETURNING event_key
    `;
    if (inserted.length === 0) return false;
  }

  if (metric === "impression") {
    await sql`
      INSERT INTO shop_ad_metrics (ad_id, impressions, updated_at)
      VALUES (${cleanId}, 1, NOW())
      ON CONFLICT (ad_id) DO UPDATE SET
        impressions = shop_ad_metrics.impressions + 1, updated_at = NOW()
    `;
  } else if (metric === "click") {
    await sql`
      INSERT INTO shop_ad_metrics (ad_id, clicks, updated_at)
      VALUES (${cleanId}, 1, NOW())
      ON CONFLICT (ad_id) DO UPDATE SET
        clicks = shop_ad_metrics.clicks + 1, updated_at = NOW()
    `;
  } else if (metric === "product_view") {
    await sql`
      INSERT INTO shop_ad_metrics (ad_id, product_views, updated_at)
      VALUES (${cleanId}, 1, NOW())
      ON CONFLICT (ad_id) DO UPDATE SET
        product_views = shop_ad_metrics.product_views + 1, updated_at = NOW()
    `;
  } else if (metric === "cart_add") {
    await sql`
      INSERT INTO shop_ad_metrics (ad_id, cart_adds, updated_at)
      VALUES (${cleanId}, 1, NOW())
      ON CONFLICT (ad_id) DO UPDATE SET
        cart_adds = shop_ad_metrics.cart_adds + 1, updated_at = NOW()
    `;
  } else {
    await sql`
      INSERT INTO shop_ad_metrics (ad_id, orders_attributed, revenue_attributed_inr, updated_at)
      VALUES (${cleanId}, 1, ${revenueInr}, NOW())
      ON CONFLICT (ad_id) DO UPDATE SET
        orders_attributed = shop_ad_metrics.orders_attributed + 1,
        revenue_attributed_inr = shop_ad_metrics.revenue_attributed_inr + ${revenueInr},
        updated_at = NOW()
    `;
  }
  return true;
}

export async function getShopStorefrontTheme(shopId: string): Promise<ShopStorefrontThemeRow | null> {
  try {
    await ensureCategoriesAndAdsSchema();
    const sql = getAdminSql();
    const rows = await sql`
      SELECT * FROM shop_storefront_themes WHERE shop_id = ${shopId} LIMIT 1
    `;
    if (!rows.length) return null;
    const r = rows[0] as Record<string, unknown>;
    return {
      shop_id: String(r.shop_id),
      preset_key: String(r.preset_key) as ShopStorefrontThemeRow["preset_key"],
      theme_slug: r.theme_slug ? String(r.theme_slug) : null,
      primary_color: String(r.primary_color || "#102B2E"),
      accent_color: String(r.accent_color || "#205651"),
      logo_url: r.logo_url ? String(r.logo_url) : null,
      hero_image_url: r.hero_image_url ? String(r.hero_image_url) : null,
      hero_headline: r.hero_headline ? String(r.hero_headline) : null,
      hero_subtitle: r.hero_subtitle ? String(r.hero_subtitle) : null,
      featured_product_ids: Array.isArray(r.featured_product_ids_json)
        ? (r.featured_product_ids_json as string[])
        : [],
      announcement_text: r.announcement_text ? String(r.announcement_text) : null,
      draft_config:
        r.draft_config_json && typeof r.draft_config_json === "object"
          ? (r.draft_config_json as Record<string, unknown>)
          : null,
      is_published: Boolean(r.is_published),
      published_at: r.published_at ? String(r.published_at) : null,
      updated_at: String(r.updated_at),
    };
  } catch {
    return null;
  }
}

function mapAdRow(r: Record<string, unknown>): ShopAdRow {
  return {
    id: String(r.id),
    shop_id: String(r.shop_id),
    shop_name: String(r.shop_name || ""),
    title: String(r.title || ""),
    subtitle: String(r.subtitle || ""),
    banner_image: r.banner_image ? String(r.banner_image) : null,
    placement: String(r.placement) as AdPlacement,
    target_category: r.target_category ? String(r.target_category) : null,
    target_product_id: r.target_product_id ? String(r.target_product_id) : null,
    target_area: r.target_area ? String(r.target_area) : null,
    cta_label: String(r.cta_label || "Shop Now"),
    coupon_code: r.coupon_code ? String(r.coupon_code) : null,
    price_inr: Number(r.price_inr || 0),
    budget_inr: Number(r.budget_inr || 0),
    priority: Number(r.priority ?? 10),
    funding_source:
      String(r.funding_source || "partner_funded") === "platform_funded"
        ? "platform_funded"
        : "partner_funded",
    template_key: r.template_key ? String(r.template_key) : null,
    campaign_type: r.campaign_type ? String(r.campaign_type) : null,
    discount_text: r.discount_text ? String(r.discount_text) : null,
    is_active: r.is_active !== false,
    approved_by: r.approved_by ? String(r.approved_by) : null,
    approved_at: r.approved_at ? String(r.approved_at) : null,
    status: String(r.status) as ShopAdRow["status"],
    starts_at: String(r.starts_at),
    ends_at: String(r.ends_at),
    admin_note: r.admin_note ? String(r.admin_note) : null,
    created_at: String(r.created_at),
  };
}

export async function listShopAds(opts?: {
  activeOnly?: boolean;
  shopId?: string;
  placement?: string;
  category?: string;
  area?: string;
  campaignType?: string;
  fundingSource?: AdFundingSource;
}): Promise<ShopAdRow[]> {
  await ensureCategoriesAndAdsSchema();
  const sql = getAdminSql();
  const rows = await sql`
    SELECT * FROM shop_advertisements
    ORDER BY COALESCE(priority, 10) DESC, created_at DESC
    LIMIT 300
  `;
  const nowMs = Date.now();
  const areaNorm = opts?.area?.trim().toLowerCase() || "";
  return (rows as Array<Record<string, unknown>>)
    .map(mapAdRow)
    .filter((a) => {
      if (opts?.shopId && a.shop_id !== opts.shopId) return false;
      if (opts?.placement && a.placement !== opts.placement) return false;
      if (opts?.fundingSource && a.funding_source !== opts.fundingSource) return false;
      if (opts?.campaignType && a.campaign_type !== opts.campaignType) return false;
      if (opts?.category && a.target_category && a.target_category !== opts.category) return false;
      if (areaNorm && a.target_area) {
        const targets = a.target_area
          .toLowerCase()
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);
        if (targets.length > 0 && !targets.some((t) => areaNorm.includes(t) || t.includes(areaNorm))) {
          return false;
        }
      }
      if (opts?.activeOnly) {
        if (a.status !== "active") return false;
        if (a.is_active === false) return false;
        const startMs = new Date(a.starts_at).getTime();
        const endMs = new Date(a.ends_at).getTime();
        if (Number.isFinite(startMs) && startMs > nowMs) return false;
        if (!Number.isFinite(endMs) || endMs <= nowMs) return false;
      }
      return true;
    });
}

export async function listShopAdsWithMetrics(opts?: {
  shopId?: string;
  fundingSource?: AdFundingSource;
}): Promise<ShopAdWithMetricsRow[]> {
  const ads = await listShopAds(opts);
  if (ads.length === 0) return [];
  const sql = getAdminSql();
  const metricRows = await sql`SELECT * FROM shop_ad_metrics`;
  const map = new Map<string, Record<string, unknown>>();
  for (const m of metricRows as Array<Record<string, unknown>>) {
    map.set(String(m.ad_id), m);
  }
  return ads.map((ad) => {
    const m = map.get(ad.id);
    const impressions = Number(m?.impressions || 0);
    const clicks = Number(m?.clicks || 0);
    return {
      ...ad,
      metrics: {
        ad_id: ad.id,
        impressions,
        clicks,
        product_views: Number(m?.product_views || 0),
        cart_adds: Number(m?.cart_adds || 0),
        orders_attributed: Number(m?.orders_attributed || 0),
        revenue_attributed_inr: Number(m?.revenue_attributed_inr || 0),
        ctr_pct: impressions > 0 ? Math.round((clicks / impressions) * 1000) / 10 : 0,
      },
    };
  });
}

export async function createShopCategoryApprovalRequest(params: {
  shopId: string;
  itemCategory: ItemCategory;
  complianceDocUrl?: string | null;
  complianceNote?: string | null;
}): Promise<string> {
  await ensureCategoriesAndAdsSchema();
  const sql = getAdminSql();
  const id = `sca_${crypto.randomUUID()}`;
  await sql`
    INSERT INTO shop_category_approvals (
      id, shop_id, item_category, status, compliance_doc_url, compliance_note
    ) VALUES (
      ${id}, ${params.shopId}, ${params.itemCategory}, 'pending_review',
      ${params.complianceDocUrl || null}, ${params.complianceNote || null}
    )
    ON CONFLICT (shop_id, item_category) DO UPDATE SET
      status = 'pending_review',
      compliance_doc_url = COALESCE(EXCLUDED.compliance_doc_url, shop_category_approvals.compliance_doc_url),
      compliance_note = COALESCE(EXCLUDED.compliance_note, shop_category_approvals.compliance_note)
  `;
  return id;
}

export async function listSubcategories(opts?: {
  categorySlug?: string;
  includeDisabled?: boolean;
}): Promise<MarketplaceSubcategoryRow[]> {
  try {
    await ensureCategoriesAndAdsSchema();
    const sql = getAdminSql();
    const rows = opts?.categorySlug
      ? await sql`
          SELECT * FROM marketplace_subcategories
          WHERE category_slug = ${opts.categorySlug}
          ORDER BY sort_order ASC, name_en ASC
        `
      : await sql`
          SELECT * FROM marketplace_subcategories
          ORDER BY category_slug ASC, sort_order ASC, name_en ASC
        `;
    return (rows as Array<Record<string, unknown>>)
      .map((r) => ({
        id: String(r.id),
        category_slug: String(r.category_slug),
        slug: String(r.slug),
        name_en: String(r.name_en),
        name_ta: String(r.name_ta || r.name_en),
        image_url: r.image_url ? String(r.image_url) : null,
        description: r.description ? String(r.description) : null,
        sort_order: Number(r.sort_order || 50),
        enabled: r.enabled !== false,
      }))
      .filter((s) => opts?.includeDisabled || s.enabled);
  } catch {
    return [];
  }
}

export async function upsertSubcategory(input: {
  category_slug: string;
  slug: string;
  name_en: string;
  name_ta?: string;
  image_url?: string | null;
  description?: string | null;
  sort_order?: number;
  enabled?: boolean;
}): Promise<MarketplaceSubcategoryRow> {
  await ensureCategoriesAndAdsSchema();
  const sql = getAdminSql();
  const catSlug = input.category_slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-");
  const subSlug = input.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
  if (!catSlug || !subSlug || subSlug.length < 2 || subSlug.length > 50) {
    throw new Error("Valid category_slug and subcategory slug (2-50 chars) are required.");
  }
  const safeImg =
    input.image_url && (input.image_url.startsWith("/") || input.image_url.startsWith("https://"))
      ? input.image_url.trim()
      : null;
  const id = `sub_${catSlug}_${subSlug}`;
  const rows = await sql`
    INSERT INTO marketplace_subcategories (
      id, category_slug, slug, name_en, name_ta, image_url, description, sort_order, enabled, updated_at
    ) VALUES (
      ${id}, ${catSlug}, ${subSlug}, ${input.name_en.trim().slice(0, 60)},
      ${(input.name_ta || input.name_en).trim().slice(0, 80)},
      ${safeImg}, ${(input.description || "").trim().slice(0, 240) || null},
      ${Math.max(1, Math.min(999, Math.round(Number(input.sort_order ?? 50))))},
      ${input.enabled !== false}, NOW()
    )
    ON CONFLICT (category_slug, slug) DO UPDATE SET
      name_en = EXCLUDED.name_en,
      name_ta = EXCLUDED.name_ta,
      image_url = COALESCE(EXCLUDED.image_url, marketplace_subcategories.image_url),
      description = EXCLUDED.description,
      sort_order = EXCLUDED.sort_order,
      enabled = EXCLUDED.enabled,
      updated_at = NOW()
    RETURNING *
  `;
  const r = rows[0] as Record<string, unknown>;
  return {
    id: String(r.id),
    category_slug: String(r.category_slug),
    slug: String(r.slug),
    name_en: String(r.name_en),
    name_ta: String(r.name_ta || r.name_en),
    image_url: r.image_url ? String(r.image_url) : null,
    description: r.description ? String(r.description) : null,
    sort_order: Number(r.sort_order || 50),
    enabled: Boolean(r.enabled),
  };
}

export async function deleteSubcategory(id: string): Promise<boolean> {
  await ensureCategoriesAndAdsSchema();
  const sql = getAdminSql();
  const rows = await sql`
    DELETE FROM marketplace_subcategories WHERE id = ${id} RETURNING id
  `;
  return rows.length > 0;
}

export async function listShopEnabledCategorySlugs(shopId: string): Promise<string[]> {
  await ensureCategoriesAndAdsSchema();
  const sql = getAdminSql();
  const rows = await sql`
    SELECT category_slug FROM shop_enabled_categories
    WHERE shop_id = ${shopId} AND enabled = TRUE
  `;
  return (rows as Array<{ category_slug: string }>).map((r) => String(r.category_slug));
}

export async function setShopEnabledCategories(
  shopId: string,
  slugs: string[]
): Promise<string[]> {
  await ensureCategoriesAndAdsSchema();
  const sql = getAdminSql();
  const clean = Array.from(
    new Set(
      slugs
        .map((s) => String(s).trim().toLowerCase())
        .filter((s) => /^[a-z0-9-]{2,40}$/.test(s))
    )
  );
  await sql`
    UPDATE shop_enabled_categories SET enabled = FALSE, updated_at = NOW()
    WHERE shop_id = ${shopId}
  `;
  for (const slug of clean) {
    await sql`
      INSERT INTO shop_enabled_categories (shop_id, category_slug, enabled, updated_at)
      VALUES (${shopId}, ${slug}, TRUE, NOW())
      ON CONFLICT (shop_id, category_slug) DO UPDATE SET enabled = TRUE, updated_at = NOW()
    `;
  }
  return clean;
}
