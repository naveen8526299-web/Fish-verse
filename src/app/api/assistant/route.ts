import { NextResponse } from "next/server";
import { readCachedFullPublicMarketplace } from "@/lib/marketplace";
import { ensureCommerceV3Schema, FISH_CATALOG_INFO_SEED } from "@/lib/commerce-v3-db";
import { getAdminSql } from "@/lib/admin-db";
import {
  buildAssistantReply,
  type AssistantLang,
  type FishInfoItem,
} from "@/lib/shopping-assistant";

// Lightweight per-instance burst limiter
const hits = new Map<string, number[]>();
function allow(ip: string): boolean {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  if (list.length >= 40) return false;
  list.push(now);
  hits.set(ip, list);
  return true;
}

async function loadFishCatalog(): Promise<FishInfoItem[]> {
  try {
    await ensureCommerceV3Schema();
    const sql = getAdminSql();
    const rows = await sql`SELECT * FROM fish_catalog_info ORDER BY name_en ASC`;
    if (rows.length > 0) {
      return rows.map((r) => ({
        id: String(r.id),
        name_en: String(r.name_en),
        name_ta: String(r.name_ta),
        aliases: Array.isArray(r.aliases) ? r.aliases.map(String) : [],
        category: String(r.category),
        nutrition_summary_en: String(r.nutrition_summary_en),
        nutrition_summary_ta: String(r.nutrition_summary_ta),
        best_for_dishes: Array.isArray(r.best_for_dishes) ? r.best_for_dishes.map(String) : [],
        bone_level: (["Low", "Medium", "High"].includes(String(r.bone_level))
          ? String(r.bone_level)
          : "Medium") as "Low" | "Medium" | "High",
        recommended_cuts: Array.isArray(r.recommended_cuts) ? r.recommended_cuts.map(String) : [],
        typical_cleaned_yield_pct: Number(r.typical_cleaned_yield_pct || 70),
        cleaning_info_en: String(r.cleaning_info_en),
        cleaning_info_ta: String(r.cleaning_info_ta),
      }));
    }
  } catch {
    // Fallback cleanly to built-in bilingual reference seed
  }
  return FISH_CATALOG_INFO_SEED.map((r) => ({
    ...r,
    aliases: [...r.aliases],
    best_for_dishes: [...r.best_for_dishes],
    recommended_cuts: [...r.recommended_cuts],
  }));
}

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
  if (!allow(ip)) {
    return NextResponse.json(
      { error: "Too many messages. Please pause a moment and try again." },
      { status: 429 }
    );
  }

  let body: { query?: string; lang?: string };
  try {
    body = (await request.json()) as { query?: string; lang?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request JSON." }, { status: 400 });
  }

  const query = String(body.query || "").trim().slice(0, 240);
  if (!query) {
    return NextResponse.json({ error: "Please enter or speak a message." }, { status: 400 });
  }
  const langPref: AssistantLang = body.lang === "ta" ? "ta" : "en";

  const [state, fishCatalog] = await Promise.all([
    readCachedFullPublicMarketplace(),
    loadFishCatalog(),
  ]);

  const reply = buildAssistantReply({
    query,
    langPref,
    shops: state.shops,
    products: state.products,
    fishCatalog,
  });

  return NextResponse.json(reply, { headers: { "Cache-Control": "no-store" } });
}
