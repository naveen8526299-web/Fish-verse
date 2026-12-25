"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Volume2, VolumeX, X } from "lucide-react";

interface AppNotification {
  id: string;
  title: string;
  body: string;
  type: string;
  priority: "normal" | "urgent";
  action_url: string | null;
  is_read: boolean;
  created_at: string;
}

function playChime() {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [784, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.14);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + i * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.14);
      osc.stop(ctx.currentTime + i * 0.14 + 0.24);
    });
  } catch {
    // Browser blocked audio until gesture
  }
}

export function NotificationBell({
  role,
  theme = "light",
}: {
  role: "shop_owner" | "super_admin";
  theme?: "light" | "dark";
}) {
  const isDark = theme === "dark";
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [popup, setPopup] = useState<AppNotification | null>(null);
  const [soundOn, setSoundOn] = useState(false);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const firstLoadRef = useRef(true);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(`fisso_sound_${role}`);
      if (saved === "1") setSoundOn(true);
    } catch {
      // Ignore storage errors
    }
  }, [role]);

  const fetchNotifs = useCallback(async () => {
    try {
      const res = await fetch(`/api/notifications?role=${role}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        notifications?: AppNotification[];
        unreadCount?: number;
      };
      const list = Array.isArray(data.notifications) ? data.notifications : [];
      setItems(list);
      setUnread(Number(data.unreadCount || 0));

      if (firstLoadRef.current) {
        firstLoadRef.current = false;
        list.forEach((n) => seenIdsRef.current.add(n.id));
        const latestUrgent = list.find((n) => !n.is_read && n.priority === "urgent");
        if (latestUrgent) setPopup(latestUrgent);
        return;
      }

      const fresh = list.find((n) => !seenIdsRef.current.has(n.id) && !n.is_read);
      list.forEach((n) => seenIdsRef.current.add(n.id));
      if (fresh) {
        setPopup(fresh);
        if (soundOn) playChime();
        if (
          typeof window !== "undefined" &&
          "Notification" in window &&
          Notification.permission === "granted"
        ) {
          try {
            new Notification(fresh.title, {
              body: fresh.body,
              icon: role === "shop_owner" ? "/icons/partner-icon-192.png" : "/icons/customer-icon-192.png",
            });
          } catch {
            // Fallback is already shown in-app
          }
        }
      }
    } catch {
      // Ignore transient network errors
    }
  }, [role, soundOn]);

  useEffect(() => {
    void fetchNotifs();
    const timer = window.setInterval(() => void fetchNotifs(), 10_000);
    const onVis = () => {
      if (document.visibilityState === "visible") void fetchNotifs();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [fetchNotifs]);

  const markRead = async (id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    setUnread((u) => Math.max(0, u - 1));
    if (popup?.id === id) setPopup(null);
    await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role, action: "mark_read", id }),
    }).catch(() => {});
  };

  const markAllRead = async () => {
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnread(0);
    setPopup(null);
    await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role, action: "mark_all_read" }),
    }).catch(() => {});
  };

  const toggleSound = async () => {
    const next = !soundOn;
    setSoundOn(next);
    try {
      window.localStorage.setItem(`fisso_sound_${role}`, next ? "1" : "0");
    } catch {
      // Ignore
    }
    if (next) {
      playChime();
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
        await Notification.requestPermission().catch(() => {});
      }
    }
  };

  return (
    <>
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={`Notifications (${unread} unread)`}
          className={`relative inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl cursor-pointer transition ${
            isDark
              ? "bg-white/5 text-slate-200 ring-1 ring-white/15 hover:bg-white/10"
              : "bg-slate-100 text-[#0F2942] ring-1 ring-slate-200 hover:bg-slate-200"
          }`}
        >
          <Bell className="h-4 w-4" />
          {unread > 0 && (
            <span className="absolute -right-1 -top-1 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white shadow">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </button>

        {open && (
          <div
            className={`absolute right-0 top-full z-50 mt-2 w-80 max-w-[92vw] overflow-hidden rounded-2xl shadow-2xl ring-1 ${
              isDark
                ? "bg-[#0B1D30] text-white ring-white/15"
                : "bg-white text-[#0F2942] ring-slate-200"
            }`}
          >
            <div
              className={`flex items-center justify-between px-4 py-3 border-b ${
                isDark ? "border-white/10" : "border-slate-200"
              }`}
            >
              <span className="text-xs font-extrabold uppercase tracking-wide">
                Alerts ({unread} new)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void toggleSound()}
                  title={soundOn ? "Sound alerts ON" : "Enable sound alerts"}
                  className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[10px] font-bold cursor-pointer ${
                    soundOn
                      ? "bg-emerald-500/20 text-emerald-500"
                      : isDark
                      ? "bg-white/10 text-slate-300"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                  {soundOn ? "ON" : "Sound"}
                </button>
                {unread > 0 && (
                  <button
                    type="button"
                    onClick={() => void markAllRead()}
                    className="inline-flex h-7 items-center gap-1 rounded-lg bg-cyan-500/15 px-2 text-[10px] font-bold text-cyan-500 cursor-pointer"
                  >
                    <CheckCheck className="h-3.5 w-3.5" /> All
                  </button>
                )}
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-slate-200/20">
              {items.length === 0 ? (
                <p className="p-6 text-center text-xs opacity-70">No alerts yet.</p>
              ) : (
                items.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3 text-xs space-y-1 ${
                      !n.is_read
                        ? isDark
                          ? "bg-cyan-500/10"
                          : "bg-amber-50/70"
                        : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-extrabold leading-tight">
                        {n.priority === "urgent" && (
                          <span className="mr-1 text-rose-500">●</span>
                        )}
                        {n.title}
                      </p>
                      {!n.is_read && (
                        <button
                          type="button"
                          onClick={() => void markRead(n.id)}
                          className="text-[10px] font-bold text-cyan-500 shrink-0 cursor-pointer"
                        >
                          Read
                        </button>
                      )}
                    </div>
                    <p className="opacity-80 leading-snug">{n.body}</p>
                    <div className="flex items-center justify-between pt-0.5 text-[10px] opacity-60">
                      <span>{new Date(n.created_at).toLocaleString("en-IN")}</span>
                      {n.action_url && (
                        <Link
                          href={n.action_url}
                          onClick={() => {
                            setOpen(false);
                            if (!n.is_read) void markRead(n.id);
                          }}
                          className="font-bold text-cyan-500 underline opacity-100"
                        >
                          Open →
                        </Link>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Floating Urgent Popup Toast */}
      {popup && (
        <div
          role="alert"
          className="fixed right-3 top-16 z-[1200] w-[340px] max-w-[calc(100vw-24px)] rounded-2xl bg-[#031628] p-4 text-white shadow-2xl ring-2 ring-amber-400/70 space-y-2"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="inline-block rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#031628]">
                {popup.type}
              </span>
              <h3 className="mt-1 text-sm font-extrabold leading-tight">{popup.title}</h3>
            </div>
            <button
              type="button"
              aria-label="Dismiss popup"
              onClick={() => setPopup(null)}
              className="rounded-lg p-1 text-slate-300 hover:bg-white/10 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-xs text-slate-200 leading-snug">{popup.body}</p>
          <div className="flex items-center justify-between gap-2 pt-1">
            {popup.action_url ? (
              <Link
                href={popup.action_url}
                onClick={() => void markRead(popup.id)}
                className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-[#031628]"
              >
                View Now →
              </Link>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() => void markRead(popup.id)}
              className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              Mark as Read
            </button>
          </div>
        </div>
      )}
    </>
  );
}
