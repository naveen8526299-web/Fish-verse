"use client";

import Image from "next/image";
import { isApiMediaUrl } from "@/lib/marketplace-types";
import type { MarketplaceSubcategoryRow } from "@/lib/categories-db";

export function SubcategoryNavBar({
  subcategories,
  selectedSlug,
  onSelect,
  accentColor = "#205651",
}: {
  subcategories: MarketplaceSubcategoryRow[];
  selectedSlug: string;
  onSelect: (slug: string) => void;
  accentColor?: string;
}) {
  if (!subcategories || subcategories.length === 0) return null;

  return (
    <div className="space-y-2 w-full max-w-full min-w-0">
      <p className="text-xs font-extrabold uppercase tracking-wider text-[#57534E]">
        Subcategories
      </p>
      <nav
        aria-label="Subcategory navigation"
        className="flex w-full max-w-full min-w-0 gap-2.5 overflow-x-auto pb-1 no-scrollbar"
      >
        <button
          type="button"
          onClick={() => onSelect("all")}
          className={`shrink-0 min-h-[44px] rounded-2xl px-4 text-xs font-extrabold ring-1 transition cursor-pointer ${
            selectedSlug === "all"
              ? "text-white ring-transparent shadow-sm"
              : "bg-white text-[#1C1917] ring-[#EAE4DC] hover:bg-[#FAF7F2]"
          }`}
          style={selectedSlug === "all" ? { backgroundColor: accentColor } : undefined}
        >
          All
        </button>
        {subcategories.map((sub) => {
          const active = selectedSlug === sub.slug;
          return (
            <button
              key={sub.id}
              type="button"
              onClick={() => onSelect(active ? "all" : sub.slug)}
              className={`shrink-0 inline-flex min-h-[44px] items-center gap-2 rounded-2xl pl-1.5 pr-3.5 text-xs font-extrabold ring-1 transition cursor-pointer ${
                active
                  ? "text-white ring-transparent shadow-sm"
                  : "bg-white text-[#1C1917] ring-[#EAE4DC] hover:bg-[#FAF7F2]"
              }`}
              style={active ? { backgroundColor: accentColor } : undefined}
            >
              {sub.image_url && (
                <span className="relative h-8 w-8 overflow-hidden rounded-xl bg-slate-100 shrink-0">
                  <Image
                    src={sub.image_url}
                    alt={sub.name_en}
                    fill
                    sizes="32px"
                    unoptimized={isApiMediaUrl(sub.image_url)}
                    className="object-cover"
                  />
                </span>
              )}
              <span className="whitespace-nowrap">{sub.name_en}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
