import Link from "next/link";
import { Home, MessageCircle, ShieldAlert } from "lucide-react";

export function ErrorStatusView({
  code,
  titleEn,
  titleTa,
  messageEn,
  actionHref = "/",
  actionLabel = "Go Home / முகப்பு",
}: {
  code: string;
  titleEn: string;
  titleTa: string;
  messageEn: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <main className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-5">
      <div className="w-full max-w-md rounded-3xl bg-white p-7 sm:p-8 shadow-xl ring-1 ring-slate-200 text-center space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#031628] text-amber-300">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <div className="space-y-1.5">
          <p className="font-mono text-xs font-extrabold uppercase tracking-wider text-[#C2410C]">
            HTTP {code}
          </p>
          <h1 className="font-display text-2xl font-extrabold text-[#031628]">{titleEn}</h1>
          <p className="text-base font-bold text-[#0F766E]">{titleTa}</p>
          <p className="text-sm text-slate-600">{messageEn}</p>
        </div>
        <div className="grid gap-2.5">
          <Link
            href={actionHref}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0F2942] px-5 text-sm font-extrabold text-white hover:bg-[#1a3b5c]"
          >
            <Home className="h-4 w-4" /> {actionLabel}
          </Link>
          <a
            href="https://wa.me/919363228912"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 text-sm font-extrabold text-white hover:bg-emerald-700"
          >
            <MessageCircle className="h-4 w-4" /> Support (+91 93632 28912)
          </a>
        </div>
      </div>
    </main>
  );
}
