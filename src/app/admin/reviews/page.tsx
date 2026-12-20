"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { DemoTag } from "@/components/admin/AdminBadges";
import { hasPerm } from "@/lib/admin-types";
import { CheckCircle2, EyeOff, RotateCcw, Star, Flag } from "lucide-react";
import { toast } from "sonner";

interface ReviewRow {
  id: string;
  shop_name: string;
  customer_name: string;
  rating: number;
  comment: string;
  flagged: boolean;
  flag_reason?: string;
  hidden: boolean;
  verified_delivered_order: boolean;
  is_demo: boolean;
}

export default function AdminReviewsPage() {
  const [items, setItems] = useState<ReviewRow[]>([]);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/reviews", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setItems(d.items || []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const moderate = async (reviewId: string, action: "hide" | "restore") => {
    const res = await fetch("/api/admin/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reviewId, action, reason: action === "hide" ? "Spam/abusive moderation" : "Restored" }),
    });
    if (res.ok) {
      toast.success(`Review ${action === "hide" ? "soft-hidden" : "restored"} & audited.`);
      await load();
    }
  };

  return (
    <AdminShell
      resource="reviews"
      title="Review Moderation"
      subtitle="Server-verified delivered order badges & soft-hide moderation (never silent hard delete)"
    >
      {({ user }) => {
        const canWrite = hasPerm(user.permissions, "reviews", "update") && !user.readOnlySupport;

        return (
          <div className="space-y-4">
            {items.map((r) => (
              <div key={r.id} className={`rounded-2xl bg-[#0A1929] p-5 ring-1 space-y-2 ${r.flagged ? "ring-rose-400/50" : "ring-white/10"} ${r.hidden ? "opacity-60" : ""}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-white">{r.customer_name}</span>
                    <span className="text-xs text-slate-400">on {r.shop_name}</span>
                    <span className="inline-flex items-center gap-0.5 text-amber-300 text-xs font-bold">
                      <Star className="h-3.5 w-3.5 fill-amber-300" /> {r.rating}/5
                    </span>
                    {r.verified_delivered_order && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                        <CheckCircle2 className="h-3 w-3" /> Verified Delivered Order
                      </span>
                    )}
                    {r.flagged && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                        <Flag className="h-3 w-3" /> Flagged: {r.flag_reason}
                      </span>
                    )}
                    <DemoTag isDemo={r.is_demo} />
                  </div>
                  {canWrite && (
                    <button
                      type="button"
                      onClick={() => void moderate(r.id, r.hidden ? "restore" : "hide")}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-bold text-white cursor-pointer"
                    >
                      {r.hidden ? <RotateCcw className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      {r.hidden ? "Restore" : "Soft-Hide"}
                    </button>
                  )}
                </div>
                <p className="text-sm text-slate-200">{r.comment}</p>
              </div>
            ))}
          </div>
        );
      }}
    </AdminShell>
  );
}
