"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FishverseLogo } from "./FishverseLogo";

const NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "Platform", href: "/platform" },
  { label: "Solutions", href: "/solutions" },
  { label: "AI Advertising", href: "/ai-advertising" },
  { label: "Seafood Intelligence", href: "/seafood-intelligence" },
  { label: "Pricing", href: "/pricing" },
  { label: "About", href: "/about" },
];

export function Navbar() {
  const pathname = usePathname();
  const [openForPath, setOpenForPath] = useState<string | null>(null);
  const open = openForPath === pathname;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenForPath(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-[#22E4F5]/15 bg-[#030E1C]/82 backdrop-blur-xl">
        <nav
          aria-label="Primary Navigation"
          className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8"
        >
          <FishverseLogo size="sm" href="/" showByline />

          <div className="hidden lg:flex items-center gap-6">
            {NAV_LINKS.map((item) => {
              const active = item.href === pathname;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`text-[13px] font-medium transition-colors duration-200 ${
                    active
                      ? "text-[#29D9F2]"
                      : "text-[#AAB8C5] hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>

          <div className="hidden lg:flex items-center gap-4">
            <Link
              href="/login"
              className="text-[13px] font-medium text-[#AAB8C5] transition-colors hover:text-white"
            >
              Login
            </Link>
            <Link
              href="/register"
              className="rounded-full bg-gradient-to-r from-[#00E5B8] via-[#22E4F5] to-[#38BDF8] px-5 py-2 text-[13px] font-bold text-[#030E1C] shadow-[0_0_26px_rgba(34,228,245,0.4)] transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98]"
            >
              Get Started
            </Link>
          </div>

          <button
            type="button"
            aria-label={open ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={open}
            onClick={() => setOpenForPath((prev) => (prev === pathname ? null : pathname))}
            className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-white/8 ring-1 ring-white/12 lg:hidden cursor-pointer"
          >
            <span className="sr-only">Menu</span>
            <span
              className={`absolute h-0.5 w-4 rounded-full bg-white transition-transform duration-300 ${
                open ? "translate-y-0 rotate-45" : "-translate-y-1.5"
              }`}
            />
            <span
              className={`absolute h-0.5 w-4 rounded-full bg-[#29D9F2] transition-opacity duration-200 ${
                open ? "opacity-0" : "opacity-100"
              }`}
            />
            <span
              className={`absolute h-0.5 w-4 rounded-full bg-white transition-transform duration-300 ${
                open ? "translate-y-0 -rotate-45" : "translate-y-1.5"
              }`}
            />
          </button>
        </nav>
      </header>

      {/* Mobile Drawer */}
      <div
        aria-hidden={!open}
        className={`fixed inset-0 z-40 flex flex-col justify-between bg-[#05121E]/98 px-6 pt-24 pb-10 backdrop-blur-2xl transition-all duration-300 lg:hidden ${
          open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <div className="flex flex-col gap-3">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setOpenForPath(null)}
              className={`font-display text-2xl font-semibold ${
                pathname === item.href ? "text-[#29D9F2]" : "text-white"
              }`}
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/contact"
            onClick={() => setOpenForPath(null)}
            className="font-display text-2xl font-semibold text-[#AAB8C5]"
          >
            Contact
          </Link>
        </div>

        <div className="flex flex-col gap-3 border-t border-white/10 pt-6">
          <div className="grid grid-cols-2 gap-3">
            <Link
              href="/dashboard"
              onClick={() => setOpenForPath(null)}
              className="rounded-xl bg-white/8 px-4 py-3 text-center text-sm font-semibold text-white ring-1 ring-white/12"
            >
              Shop Dashboard
            </Link>
            <Link
              href="/s/marina-fresh-catch"
              onClick={() => setOpenForPath(null)}
              className="rounded-xl bg-white/8 px-4 py-3 text-center text-sm font-semibold text-[#29D9F2] ring-1 ring-[#29D9F2]/25"
            >
              QR Storefront
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Link
              href="/login"
              onClick={() => setOpenForPath(null)}
              className="rounded-full bg-white/10 px-4 py-3 text-center text-sm font-semibold text-white"
            >
              Login
            </Link>
            <Link
              href="/register"
              onClick={() => setOpenForPath(null)}
              className="rounded-full bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] px-4 py-3 text-center text-sm font-bold text-[#061526]"
            >
              Get Started
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
