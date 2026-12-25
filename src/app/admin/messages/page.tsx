"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { MessageCircle, Send } from "lucide-react";
import { toast } from "sonner";

interface MsgRow {
  id: string;
  title: string;
  body: string;
  category: string;
  priority: string;
  target_scope: string;
  sent_count: number;
  read_count: number;
  created_at: string;
}

interface ShopOpt {
  id: string;
  name: string;
  owner_phone: string;
  area: string;
  is_online: boolean;
  sub_status: string;
}

export default function AdminMessagesPage() {
  const [messages, setMessages] = useState<MsgRow[]>([]);
  const [shops, setShops] = useState<ShopOpt[]>([]);
  const [audience, setAudience] = useState<"all" | "open_only" | "no_items_only" | "expiring_soon" | "expired_only" | "selected_shops">("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState("announcement");
  const [priority, setPriority] = useState<"normal" | "urgent">("urgent");
  const [sendPopup, setSendPopup] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/messages", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setMessages(d.messages || []);
      setShops(d.shops || []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (audience === "selected_shops" && selectedIds.length === 0) {
      toast.error("Select at least one shop.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audience,
          targetShopIds: selectedIds,
          title,
          body,
          category,
          priority,
          sendPopup,
        }),
      });
      const d = (await res.json()) as { sentCount?: number; error?: string };
      if (!res.ok) {
        toast.error(d.error || "Could not send message.");
        return;
      }
      toast.success(`Sent to ${d.sentCount ?? 0} shop owner(s)!`);
      setTitle("");
      setBody("");
      setSelectedIds([]);
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell
      resource="content"
      title="Direct & Broadcast Messages"
      subtitle="Message all shop owners or targeted groups with live popup alerts & WhatsApp nudges"
    >
      {({ user }) => (
        <div className="space-y-6">
          {!user.readOnlySupport && (
            <form onSubmit={send} className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-cyan-400/30 space-y-4">
              <h2 className="text-base font-extrabold text-white">Send Message to Shop Owners</h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <select value={audience} onChange={(e) => setAudience(e.target.value as typeof audience)} className="min-h-[44px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15">
                  <option value="all">All Shop Owners</option>
                  <option value="open_only">Open Shops Only</option>
                  <option value="no_items_only">No Items Added Yet</option>
                  <option value="expiring_soon">Trial / Expiring Soon</option>
                  <option value="expired_only">Expired / Grace Period</option>
                  <option value="selected_shops">Select Specific Shop(s)</option>
                </select>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="min-h-[44px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15">
                  <option value="announcement">Announcement</option>
                  <option value="offer">Offer / Promo</option>
                  <option value="subscription">Subscription Reminder</option>
                  <option value="items_reminder">Add Items Reminder</option>
                  <option value="complaint">Complaint Follow-up</option>
                </select>
                <select value={priority} onChange={(e) => setPriority(e.target.value as "normal" | "urgent")} className="min-h-[44px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15">
                  <option value="urgent">Urgent (Top Popup)</option>
                  <option value="normal">Normal</option>
                </select>
              </div>

              {audience === "selected_shops" && (
                <div className="grid gap-2 sm:grid-cols-3 rounded-xl bg-[#061526] p-3 ring-1 ring-white/10 max-h-48 overflow-y-auto">
                  {shops.map((s) => {
                    const checked = selectedIds.includes(s.id);
                    const digits = (s.owner_phone || "").replace(/\D/g, "").slice(-10);
                    return (
                      <div key={s.id} className="flex items-center justify-between gap-2 text-xs">
                        <label className="flex items-center gap-2 cursor-pointer min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSelectedIds((prev) =>
                                e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id)
                              )
                            }
                            className="h-4 w-4 accent-cyan-400"
                          />
                          <span className="truncate font-semibold text-white">{s.name}</span>
                        </label>
                        {digits.length === 10 && (
                          <a
                            href={`https://wa.me/91${digits}?text=${encodeURIComponent(`${title}\n\n${body}`)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Send same message on WhatsApp"
                            className="text-emerald-400 shrink-0"
                          >
                            <MessageCircle className="h-4 w-4" />
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Message Headline *" className="w-full min-h-[44px] rounded-xl bg-[#061526] px-3.5 text-sm font-bold text-white ring-1 ring-white/15" />
              <textarea required rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write clear English / Tamil message for shop owners..." className="w-full rounded-xl bg-[#061526] p-3.5 text-sm text-white ring-1 ring-white/15" />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer">
                  <input type="checkbox" checked={sendPopup} onChange={(e) => setSendPopup(e.target.checked)} className="h-4 w-4 accent-amber-400" />
                  Also show as urgent top popup notification
                </label>
                <button type="submit" disabled={busy} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-cyan-500 px-5 text-xs font-extrabold text-[#061526] cursor-pointer disabled:opacity-60">
                  <Send className="h-4 w-4" /> {busy ? "Sending..." : "Send Message Now"}
                </button>
              </div>
            </form>
          )}

          {/* Sent History & Read Tracker */}
          <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
            <h2 className="text-sm font-bold text-white">Message History &amp; Read Tracker</h2>
            {messages.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No messages sent yet.</p>
            ) : (
              <div className="space-y-2.5">
                {messages.map((m) => (
                  <div key={m.id} className="rounded-xl bg-[#061526] p-4 ring-1 ring-white/10 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-white text-sm">{m.title}</span>
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="rounded-full bg-cyan-500/20 px-2.5 py-0.5 font-bold text-cyan-200">
                          Sent to {m.sent_count} • Read by {m.read_count}
                        </span>
                        <span className="rounded-full bg-white/10 px-2 py-0.5 font-bold uppercase text-slate-300">
                          {m.priority}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-300">{m.body}</p>
                    <p className="text-[10px] text-slate-500">{new Date(m.created_at).toLocaleString("en-IN")}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
