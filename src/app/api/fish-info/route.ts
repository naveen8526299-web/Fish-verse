import { NextResponse } from "next/server";
import { ensureCommerceV3Schema } from "@/lib/commerce-v3-db";
import { getAdminSql } from "@/lib/admin-db";

export async function GET(request: Request) {
  try {
    await ensureCommerceV3Schema();
    const sql = getAdminSql();
    const url = new URL(request.url);
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    const category = (url.searchParams.get("category") || "all").trim().toLowerCase();
    const dish = (url.searchParams.get("dish") || "all").trim().toLowerCase();
    const bone = (url.searchParams.get("bone") || "all").trim().toLowerCase();

    const rows = await sql`SELECT * FROM fish_catalog_info ORDER BY name_en ASC`;
    const filtered = rows.filter((r) => {
      const aliases = Array.isArray(r.aliases) ? (r.aliases as string[]) : [];
      const dishes = Array.isArray(r.best_for_dishes) ? (r.best_for_dishes as string[]) : [];
      if (category !== "all" && String(r.category).toLowerCase() !== category) return false;
      if (bone !== "all" && String(r.bone_level).toLowerCase() !== bone) return false;
      if (dish !== "all" && !dishes.some((d) => d.toLowerCase() === dish)) return false;
      if (q) {
        const hay = [
          String(r.name_en || ""),
          String(r.name_ta || ""),
          ...aliases.map(String),
          ...dishes.map(String),
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    return NextResponse.json(
      { items: filtered, total: filtered.length },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
    );
  } catch {
    return NextResponse.json({ error: "Could not load fish catalog info." }, { status: 500 });
  }
}
