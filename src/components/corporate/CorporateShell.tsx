import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { BackButton } from "@/components/BackButton";

const CORP_NAV = [
  { href: "/our-story", label: "Our Story" },
  { href: "/our-platform", label: "Platform" },
  { href: "/business", label: "Business" },
  { href: "/partner-with-us", label: "Partners" },
  { href: "/careers", label: "Careers" },
  { href: "/news", label: "News" },
  { href: "/press", label: "Press" },
];

export function CorporateShell({
  activePath,
  children,
}: {
  activePath: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F2] text-[#102B2E]">
      <header className="sticky top-0 z-40 border-b border-[#DCE3DD] bg-[#F8F7F2]/95 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-3 py-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 shrink-0">
            <BackButton fallbackHref="/" label="Back" compact />
            <Link href="/our-platform" className="flex items-center gap-2 shrink-0 min-h-[42px]">
              <Image
                src="/icons/customer-logo.webp"
                alt="FissoFish"
                width={36}
                height={36}
                priority
                className="h-9 w-9 rounded-xl object-cover ring-1 ring-[#DCE3DD]"
              />
              <div className="leading-tight">
                <span className="font-display text-base font-extrabold text-[#102B2E] block">
                  FissoFish
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#205651] block">
                  Corporate
                </span>
              </div>
            </Link>
          </div>

          <nav aria-label="Corporate navigation" className="hidden lg:flex items-center gap-1">
            {CORP_NAV.map((item) => {
              const active = activePath === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`min-h-[38px] inline-flex items-center rounded-full px-3.5 text-xs font-extrabold transition ${
                    active
                      ? "bg-[#102B2E] text-white"
                      : "text-[#102B2E] hover:bg-[#E7EFE9]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <Link
            href="/"
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-[#205651] px-4 text-xs font-extrabold text-white hover:bg-[#102B2E]"
          >
            Marketplace <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="lg:hidden border-t border-[#DCE3DD]/70 bg-white/80">
          <div className="mx-auto max-w-6xl px-3 py-1.5 flex gap-1.5 overflow-x-auto no-scrollbar">
            {CORP_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`shrink-0 min-h-[34px] inline-flex items-center rounded-full px-3 text-[11px] font-extrabold ${
                  activePath === item.href
                    ? "bg-[#102B2E] text-white"
                    : "bg-[#E7EFE9]/70 text-[#102B2E]"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 space-y-10">
        {children}
      </main>

      <footer className="mt-12 border-t border-[#DCE3DD] bg-[#102B2E] text-[#E7EFE9]">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div className="space-y-2">
            <p className="font-display text-xl font-extrabold text-[#F8F7F2]">FissoFish</p>
            <p className="text-[#E7EFE9]/80 leading-relaxed">
              Your Trusted Local Fresh Food Marketplace. Initial launch market: Coimbatore, Tamil Nadu, India.
            </p>
          </div>
          <div className="space-y-2">
            <p className="font-extrabold uppercase tracking-wider text-[#F2EAE0]">Company</p>
            <ul className="space-y-1.5">
              <li><Link href="/our-story" className="hover:underline">Our Story &amp; Mission</Link></li>
              <li><Link href="/our-platform" className="hover:underline">Our Platform</Link></li>
              <li><Link href="/careers" className="hover:underline">Careers</Link></li>
              <li><Link href="/news" className="hover:underline">News &amp; Updates</Link></li>
              <li><Link href="/press" className="hover:underline">Press &amp; Brand Kit</Link></li>
            </ul>
          </div>
          <div className="space-y-2">
            <p className="font-extrabold uppercase tracking-wider text-[#F2EAE0]">Ecosystem</p>
            <ul className="space-y-1.5">
              <li><Link href="/" className="hover:underline">Customer Marketplace</Link></li>
              <li><Link href="/partner-with-us" className="hover:underline">Partner With Us</Link></li>
              <li><Link href="/business" className="hover:underline">Business &amp; Partnerships</Link></li>
              <li><Link href="/business/investor-information" className="hover:underline">Investor Information (Private)</Link></li>
            </ul>
          </div>
          <div className="space-y-2">
            <p className="font-extrabold uppercase tracking-wider text-[#F2EAE0]">Legal &amp; Support</p>
            <ul className="space-y-1.5">
              <li><Link href="/privacy" className="hover:underline">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:underline">Terms &amp; Conditions</Link></li>
              <li><Link href="/partner-terms" className="hover:underline">Partner Terms</Link></li>
              <li><Link href="/help" className="hover:underline">Help Centre</Link></li>
              <li><Link href="/contact" className="hover:underline">Contact</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-[11px] text-[#E7EFE9]/70">
          © 2027 FissoFish • Coimbatore, Tamil Nadu, India
        </div>
      </footer>
    </div>
  );
}
