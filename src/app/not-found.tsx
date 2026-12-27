import Link from "next/link";
import { Fish, Home, MapPin } from "lucide-react";
import { SEO_CATEGORIES, COIMBATORE_LOCALITIES } from "@/lib/seo-config";

export default function NotFoundPage() {
  return (
    <main className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-5">
      <div className="w-full max-w-lg rounded-3xl bg-white p-7 sm:p-9 shadow-xl ring-1 ring-slate-200 text-center space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#031628] text-cyan-300">
          <Fish className="h-7 w-7" />
        </div>
        <div className="space-y-1.5">
          <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-[#C2410C]">
            Error 404
          </p>
          <h1 className="font-display text-2xl font-extrabold text-[#031628]">
            Page not found
          </h1>
          <p className="text-sm text-slate-600">
            This shop or page may have moved or is not published yet. Browse fresh shops across Coimbatore below.
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0F2942] px-5 text-sm font-extrabold text-white hover:bg-[#1a3b5c]"
        >
          <Home className="h-4 w-4" /> Back to FissoFish Home
        </Link>

        <div className="pt-2 border-t border-slate-100 space-y-2.5 text-left">
          <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
            Browse Categories
          </p>
          <div className="flex flex-wrap gap-2">
            {SEO_CATEGORIES.filter((c) => c.slug !== "pigeon").map((c) => (
              <Link
                key={c.slug}
                href={`/category/${c.slug}`}
                className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-[#0F2942] hover:bg-slate-200"
              >
                {c.emoji} {c.nameEn}
              </Link>
            ))}
          </div>
          <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500 pt-2">
            Coimbatore Localities
          </p>
          <div className="flex flex-wrap gap-1.5">
            {COIMBATORE_LOCALITIES.slice(0, 6).map((l) => (
              <Link
                key={l.slug}
                href={`/coimbatore/${l.slug}`}
                className="inline-flex items-center gap-1 rounded-full bg-cyan-50 px-2.5 py-1 text-xs font-semibold text-[#0F2942]"
              >
                <MapPin className="h-3 w-3 text-[#0F766E]" /> {l.name}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
