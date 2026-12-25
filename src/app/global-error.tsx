"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex items-center justify-center bg-[#031628] p-4 font-sans text-white">
        <div className="w-full max-w-md rounded-3xl bg-[#0A1929] p-6 sm:p-8 text-center ring-1 ring-white/15 space-y-4">
          <h1 className="text-xl font-extrabold">FissoFish — Temporary Issue</h1>
          <p className="text-sm text-slate-300">
            ஏதோ சிறிய பிழை ஏற்பட்டது. தயவுசெய்து மீண்டும் முயற்சிக்கவும்.
          </p>
          <div className="grid gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => reset()}
              className="min-h-[48px] w-full rounded-2xl bg-cyan-500 px-4 text-base font-extrabold text-[#031628] cursor-pointer"
            >
              Reload App / மீண்டும் திற
            </button>
            <a
              href="https://wa.me/919363228912?text=Hi%20FissoFish%20Support%2C%20I%20need%20help%20with%20an%20app%20error."
              className="min-h-[48px] w-full inline-flex items-center justify-center rounded-2xl bg-emerald-600 px-4 text-base font-extrabold text-white"
            >
              WhatsApp Help (+91 93632 28912)
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
