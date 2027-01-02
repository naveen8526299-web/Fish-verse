export type StoreThemeSlug =
  | "fresh_seafood"
  | "premium_butcher"
  | "modern_chicken"
  | "daily_essentials"
  | "multi_category";

export interface StoreThemePreset {
  slug: StoreThemeSlug;
  label: string;
  description: string;
  primaryColor: string;
  accentColor: string;
  heroGradient: string;
  badgeBg: string;
  badgeText: string;
  defaultHeadline: string;
  defaultSubtitle: string;
  fallbackBanner: string;
}

export const STORE_THEME_PRESETS: Record<StoreThemeSlug, StoreThemePreset> = {
  fresh_seafood: {
    slug: "fresh_seafood",
    label: "Fresh Seafood Store",
    description: "Deep coastal slate-blue showcase built for fish, prawns, crab & squid.",
    primaryColor: "#082F49",
    accentColor: "#0C4A6E",
    heroGradient: "linear-gradient(125deg, #082F49 0%, #0C4A6E 60%, #0F766E 100%)",
    badgeBg: "#E0F2FE",
    badgeText: "#0C4A6E",
    defaultHeadline: "Fresh Seafood Delivered from Our Shop to Your Kitchen.",
    defaultSubtitle: "Cleaned fish, prawns, crab & custom cuts prepared to order.",
    fallbackBanner: "/images/hero-seer-editorial.webp",
  },
  premium_butcher: {
    slug: "premium_butcher",
    label: "Premium Butcher Store",
    description: "Rich heritage wine-crimson layout designed for goat mutton & meat cuts.",
    primaryColor: "#2D0611",
    accentColor: "#881337",
    heroGradient: "linear-gradient(125deg, #2D0611 0%, #881337 65%, #9F1239 100%)",
    badgeBg: "#FFE4E6",
    badgeText: "#881337",
    defaultHeadline: "Premium Mutton for Your Favourite Meals.",
    defaultSubtitle: "Tender curry cuts, biryani pieces, chops, keema & soup bones.",
    fallbackBanner: "/images/cat-mutton.webp",
  },
  modern_chicken: {
    slug: "modern_chicken",
    label: "Modern Chicken Store",
    description: "Warm roasted spice-amber presentation for chicken & country poultry.",
    primaryColor: "#431407",
    accentColor: "#9A3412",
    heroGradient: "linear-gradient(125deg, #431407 0%, #9A3412 65%, #C2410C 100%)",
    badgeBg: "#FFEDD5",
    badgeText: "#9A3412",
    defaultHeadline: "Fresh Chicken. Quality Cuts. Trusted Service.",
    defaultSubtitle: "Skinless, boneless, whole birds, drumsticks & biryani cuts.",
    fallbackBanner: "/images/cat-chicken.webp",
  },
  daily_essentials: {
    slug: "daily_essentials",
    label: "Daily Essentials Store",
    description: "Clean farm green aesthetic tailored for country eggs, trays & marinades.",
    primaryColor: "#143323",
    accentColor: "#166534",
    heroGradient: "linear-gradient(125deg, #143323 0%, #166534 65%, #15803D 100%)",
    badgeBg: "#DCFCE7",
    badgeText: "#166534",
    defaultHeadline: "Farm-Fresh Daily Essentials Straight to Your Home.",
    defaultSubtitle: "Country eggs, white egg packs, trays & ready-to-cook items.",
    fallbackBanner: "/images/cat-eggs.webp",
  },
  multi_category: {
    slug: "multi_category",
    label: "Multi-Category Food Store",
    description: "Signature FissoFish editorial marine theme for multi-category shops.",
    primaryColor: "#102B2E",
    accentColor: "#205651",
    heroGradient: "linear-gradient(125deg, #102B2E 0%, #205651 75%, #2D6A62 100%)",
    badgeBg: "#E7EFE9",
    badgeText: "#102B2E",
    defaultHeadline: "Your Trusted Local Fresh Food Store.",
    defaultSubtitle: "Fresh fish, chicken, mutton & daily essentials under one roof.",
    fallbackBanner: "/images/counter-display.webp",
  },
};

export const STORE_THEME_LIST: StoreThemePreset[] = Object.values(STORE_THEME_PRESETS);

export function inferStoreThemeFromCategories(categories: string[]): StoreThemeSlug {
  const unique = Array.from(new Set(categories.map((c) => String(c).toLowerCase())));
  if (unique.length > 1) return "multi_category";
  const single = unique[0] || "fish";
  if (single === "fish") return "fresh_seafood";
  if (single === "chicken" || single === "duck" || single === "quail" || single === "turkey") {
    return "modern_chicken";
  }
  if (single === "mutton" || single === "pork") return "premium_butcher";
  if (single === "eggs_marinades" || single === "eggs") return "daily_essentials";
  return "multi_category";
}

export function resolveStoreTheme(slug?: string | null, categories: string[] = []): StoreThemePreset {
  if (slug && slug in STORE_THEME_PRESETS) {
    return STORE_THEME_PRESETS[slug as StoreThemeSlug];
  }
  return STORE_THEME_PRESETS[inferStoreThemeFromCategories(categories)];
}
