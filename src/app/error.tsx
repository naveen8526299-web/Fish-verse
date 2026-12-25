"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw, MessageCircle, Home } from "lucide-react";

export default function AppErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log minimal diagnostic metadata without leaking tokens/PII
    console.error("AppErrorBoundary:", error.name, error.digest || "");
  }, [error]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center bg-[#F8FAFC] p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 sm:p-8 shadow-xl ring-1 ring-slate-200 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <div className="space-y-1.5">
          <h1 className="font-display text-xl font-extrabold text-[#031628]">
            Something went wrong
          </h1>
          <p className="text-base font-bold text-[#0F2942]">
            ஏதோ சிறிய தொழில்நுட்பப் பிழை ஏற்பட்டது
          </p>
          <p className="text-sm text-slate-600">
            Please tap Try Again. If the problem continues, reach FissoFish Support on WhatsApp.
          </p>
        </div>
        <div className="grid gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0F2942] px-5 text-base font-extrabold text-white hover:bg-[#1a3b5c] cursor-pointer"
          >
            <RefreshCw className="h-5 w-5" /> Try Again / மீண்டும் முயற்சி
          </button>
          <Link
            href="/"
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-slate-100 px-5 text-base font-bold text-[#0F2942] hover:bg-slate-200"
          >
            <Home className="h-5 w-5" /> Go Home / முகப்பு
          </Link>
          <a
            href="https://wa.me/919363228912?text=Hi%20FissoFish%20Support%2C%20I%20saw%20an%20error%20on%20the%20app."
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 text-base font-extrabold text-white hover:bg-emerald-700"
          >
            <MessageCircle className="h-5 w-5" /> WhatsApp Help (+91 93632 28912)
          </a>
        </div>
      </div>
    </div>
  );
}
