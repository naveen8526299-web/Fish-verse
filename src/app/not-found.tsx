import Link from "next/link";
import { Fish, Home, MapPin } from "lucide-react";
import { SEO_CATEGORIES, COIMBATORE_LOCALITIES } from "@/lib/seo-config";
import { BackButton } from "@/components/BackButton";

export default function NotFoundPage() {
  return (
    <main className="min-h-screen bg-[#F8F7F2] text-[#102B2E] flex items-center justify-center p-5">
      <div className="w-full max-w-lg rounded-3xl bg-white p-7 sm:p-9 shadow-sm ring-1 ring-[#DCE3DD] text-center space-y-5">
        <div className="flex justify-start">
          <BackButton fallbackHref="/" label="Back" compact />
        </div>
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#102B2E] text-[#E7EFE9]">
          <Fish className="h-7 w-7" />
        </div>
        <div className="space-y-1.5">
          <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-[#205651]">
            Error 404
          </p>
          <h1 className="font-display text-2xl font-extrabold text-[#102B2E]">
            Page not found
          </h1>
          <p className="text-sm text-[#2E4649]">
            This shop or page may have moved or is not published yet. Browse fresh shops across Coimbatore below.
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#205651] px-5 text-sm font-extrabold text-white hover:bg-[#102B2E]"
        >
          <Home className="h-4 w-4" /> Back to FissoFish Home
        </Link>

        <div className="pt-2 border-t border-[#DCE3DD] space-y-2.5 text-left">
          <p className="text-xs font-extrabold uppercase tracking-wide text-[#2E4649]">
            Browse Categories
          </p>
          <div className="flex flex-wrap gap-2">
            {SEO_CATEGORIES.filter((c) => ["fish", "chicken", "mutton", "eggs"].includes(c.slug)).map((c) => (
              <Link
                key={c.slug}
                href={`/category/${c.slug}`}
                className="rounded-full bg-[#E7EFE9] px-3 py-1.5 text-xs font-bold text-[#102B2E] hover:bg-[#d7e5dc]"
              >
                {c.emoji} {c.nameEn}
              </Link>
            ))}
          </div>
          <p className="text-xs font-extrabold uppercase tracking-wide text-[#2E4649] pt-2">
            Coimbatore Localities
          </p>
          <div className="flex flex-wrap gap-1.5">
            {COIMBATORE_LOCALITIES.slice(0, 6).map((l) => (
              <Link
                key={l.slug}
                href={`/coimbatore/${l.slug}`}
                className="inline-flex items-center gap-1 rounded-full bg-[#F8F7F2] px-2.5 py-1 text-xs font-semibold text-[#102B2E] ring-1 ring-[#DCE3DD]"
              >
                <MapPin className="h-3 w-3 text-[#205651]" /> {l.name}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
