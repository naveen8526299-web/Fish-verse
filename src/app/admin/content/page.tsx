"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { DemoTag } from "@/components/admin/AdminBadges";
import { hasPerm } from "@/lib/admin-types";
import { ShieldCheck, Send } from "lucide-react";
import { toast } from "sonner";

interface BannerRow {
  id: string;
  slot: string;
  title_en: string;
  title_ta: string;
  subtitle_en: string;
  active: boolean;
  is_demo: boolean;
}

export default function AdminContentPage() {
  const [banners, setBanners] = useState<BannerRow[]>([]);
  const [consent, setConsent] = useState({ consented: 0, excluded: 0 });
  const [channel, setChannel] = useState<"whatsapp" | "sms" | "push">("whatsapp");
  const [title, setTitle] = useState("");
  const [bodyEn, setBodyEn] = useState("");
  const [bodyTa, setBodyTa] = useState("");
  const [area, setArea] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/content", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setBanners(d.banners || []);
      setConsent(d.consentSummary || { consented: 0, excluded: 0 });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const sendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "send_broadcast", channel, title, body_en: bodyEn, body_ta: bodyTa, target_area: area }),
    });
    const d = (await res.json()) as { consentedCount?: number; excludedCount?: number; error?: string };
    if (!res.ok) {
      toast.error(d.error || "Blocked.");
      return;
    }
    toast.success(`Queued for ${d.consentedCount} consented users (${d.excludedCount} unconsented strictly excluded).`);
    setTitle("");
    setBodyEn("");
    setBodyTa("");
  };

  return (
    <AdminShell
      resource="content"
      title="Content & Notification Composer"
      subtitle="Banners, Tamil/English UI copy & strict consent-gated marketing broadcasts"
    >
      {({ user }) => {
        const canWrite = hasPerm(user.permissions, "content", "create") && !user.readOnlySupport;

        return (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
              <h2 className="text-sm font-bold text-white">Home Banners &amp; Tamil/English Copy</h2>
              {banners.map((b) => (
                <div key={b.id} className="rounded-xl bg-[#061526] p-4 ring-1 ring-white/10 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-cyan-300">{b.slot}</span>
                    <DemoTag isDemo={b.is_demo} />
                  </div>
                  <p className="font-bold text-white text-sm">{b.title_en}</p>
                  <p className="text-xs text-cyan-200">{b.title_ta}</p>
                  <p className="text-xs text-slate-400">{b.subtitle_en}</p>
                </div>
              ))}
            </div>

            <form onSubmit={sendBroadcast} className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-4">
              <h2 className="text-sm font-bold text-white">Notification Composer (Consent-Gated)</h2>
              <div className="flex items-center gap-2 rounded-xl bg-emerald-500/15 p-3 text-xs text-emerald-200 ring-1 ring-emerald-400/35">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>
                  Targeting <strong>{consent.consented}</strong> consented users only.{" "}
                  <strong>{consent.excluded}</strong> unconsented/blocked users are strictly excluded.
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select aria-label="Channel" value={channel} onChange={(e) => setChannel(e.target.value as "whatsapp" | "sms" | "push")} className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15">
                  <option value="whatsapp">WhatsApp</option>
                  <option value="sms">SMS</option>
                  <option value="push">Push Notification</option>
                </select>
                <input value={area} onChange={(e) => setArea(e.target.value)} placeholder="Area (blank = All)" className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs text-white ring-1 ring-white/15" />
              </div>
              <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Campaign Title" className="w-full min-h-[42px] rounded-xl bg-[#061526] px-3 text-sm text-white ring-1 ring-white/15" />
              <textarea required rows={2} value={bodyEn} onChange={(e) => setBodyEn(e.target.value)} placeholder="English Message..." className="w-full rounded-xl bg-[#061526] px-3 py-2 text-sm text-white ring-1 ring-white/15" />
              <textarea rows={2} value={bodyTa} onChange={(e) => setBodyTa(e.target.value)} placeholder="தமிழ் செய்தி (optional)..." className="w-full rounded-xl bg-[#061526] px-3 py-2 text-sm text-white ring-1 ring-white/15" />
              {canWrite && (
                <button type="submit" className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 text-sm font-extrabold text-[#061526] cursor-pointer">
                  <Send className="h-4 w-4" /> Queue Consented Broadcast (Preview)
                </button>
              )}
            </form>
          </div>
        );
      }}
    </AdminShell>
  );
}
