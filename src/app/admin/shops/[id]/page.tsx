"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { DemoTag, ReasonConfirmModal, StatusPill } from "@/components/admin/AdminBadges";
import { hasPerm } from "@/lib/admin-types";
import { ArrowLeft, FileText, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

interface ShopDetail {
  id: string;
  name: string;
  owner_name: string;
  owner_phone: string;
  area: string;
  pincode: string;
  address: string;
  fssai_number: string;
  status: string;
  subscription_status: string;
  is_demo: boolean;
  kyc_docs: Array<{ type: string; label: string; url: string; verified?: boolean }>;
  notes: Array<{ at: string; by: string; text: string }>;
}

export default function AdminShopDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [shop, setShop] = useState<ShopDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [noteText, setNoteText] = useState("");
  const [pendingAction, setPendingAction] = useState<{
    action: "approve" | "reject" | "request_info" | "suspend" | "reactivate";
    title: string;
    danger?: boolean;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/shops?id=${encodeURIComponent(id)}`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setShop(d.shop || null);
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const runAction = async (
    action: "approve" | "reject" | "request_info" | "suspend" | "reactivate",
    reason: string
  ) => {
    const res = await fetch("/api/admin/shops", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shopId: id, action, reason }),
    });
    const d = (await res.json()) as { error?: string; shop?: ShopDetail };
    if (!res.ok) {
      toast.error(d.error || "Action blocked.");
      return;
    }
    toast.success(`Shop action "${action}" saved & audited.`);
    setPendingAction(null);
    if (d.shop) setShop(d.shop);
  };

  const addNote = async () => {
    if (!noteText.trim()) return;
    const res = await fetch("/api/admin/shops", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shopId: id, action: "add_note", note: noteText.trim() }),
    });
    if (res.ok) {
      setNoteText("");
      toast.success("Internal note added & audited.");
      await load();
    } else {
      const err = (await res.json()) as { error?: string };
      toast.error(err.error || "Could not add note.");
    }
  };

  return (
    <AdminShell
      resource="shops"
      title={shop?.name || "Shop Detail"}
      subtitle="KYC documents, verification status, actions & internal notes"
    >
      {({ user }) => {
        const canUpdate = hasPerm(user.permissions, "shops", "update") && !user.readOnlySupport;

        return (
          <div className="space-y-6">
            <Link
              href="/admin/shops"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/5 px-3 text-xs font-bold text-slate-200 hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4" /> Back to Shops
            </Link>

            {loading || !shop ? (
              <div className="rounded-2xl bg-[#0A1929] p-8 text-center text-sm text-slate-400">
                {loading ? "Loading shop profile…" : "Shop not found."}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#0A1929] p-6 ring-1 ring-white/10">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-2xl font-extrabold text-white">{shop.name}</h2>
                      <StatusPill status={shop.status} />
                      <DemoTag isDemo={shop.is_demo} />
                    </div>
                    <p className="text-sm text-slate-300">{shop.address}</p>
                    <p className="text-xs text-slate-400 font-mono">
                      Owner: {shop.owner_name} • FSSAI: {shop.fssai_number || "Not submitted"} • Pin: {shop.pincode}
                    </p>
                  </div>

                  {canUpdate && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setPendingAction({ action: "approve", title: "Approve Shop (Go Live)" })}
                        className="min-h-[42px] rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingAction({ action: "request_info", title: "Request More Info" })}
                        className="min-h-[42px] rounded-xl bg-amber-600 px-3.5 text-xs font-bold text-white cursor-pointer"
                      >
                        Request Info
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingAction({ action: "suspend", title: "Suspend Shop", danger: true })}
                        className="min-h-[42px] rounded-xl bg-orange-600 px-3.5 text-xs font-bold text-white cursor-pointer"
                      >
                        Suspend
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingAction({ action: "reject", title: "Reject Shop", danger: true })}
                        className="min-h-[42px] rounded-xl bg-rose-600 px-3.5 text-xs font-bold text-white cursor-pointer"
                      >
                        Reject
                      </button>
                      {shop.status === "suspended" && (
                        <button
                          type="button"
                          onClick={() => setPendingAction({ action: "reactivate", title: "Reactivate Shop" })}
                          className="min-h-[42px] rounded-xl bg-cyan-600 px-3.5 text-xs font-bold text-white cursor-pointer"
                        >
                          Reactivate
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                  {/* KYC Docs Viewer */}
                  <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-4">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <FileText className="h-4 w-4 text-cyan-300" /> KYC &amp; Compliance Documents
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Private KYC certificates should be served via short-lived signed URLs (never public buckets).
                    </p>
                    <div className="space-y-2.5">
                      {(Array.isArray(shop.kyc_docs) && shop.kyc_docs.length > 0
                        ? shop.kyc_docs
                        : [{ type: "FSSAI Certificate", label: "Pending upload", url: "", verified: false }]
                      ).map((doc, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-3 rounded-xl bg-[#061526] p-3 ring-1 ring-white/10"
                        >
                          <div>
                            <p className="text-sm font-semibold text-white">{doc.type}</p>
                            <p className="text-xs text-slate-400">{doc.label}</p>
                          </div>
                          {doc.verified && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Internal Notes History */}
                  <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-4">
                    <h3 className="text-sm font-bold text-white">Internal Admin Notes</h3>
                    {canUpdate && (
                      <div className="flex gap-2">
                        <input
                          value={noteText}
                          onChange={(e) => setNoteText(e.target.value)}
                          placeholder="Add internal review note..."
                          aria-label="Internal review note"
                          className="flex-1 min-h-[42px] rounded-xl bg-[#061526] px-3 text-sm text-white ring-1 ring-white/15"
                        />
                        <button
                          type="button"
                          onClick={addNote}
                          className="min-h-[42px] rounded-xl bg-cyan-500 px-4 text-xs font-bold text-[#061526] cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    )}
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {(Array.isArray(shop.notes) ? shop.notes : []).map((n, i) => (
                        <div key={i} className="rounded-xl bg-[#061526] p-3 text-xs ring-1 ring-white/5">
                          <p className="text-slate-200">{n.text}</p>
                          <p className="mt-1 text-[10px] text-slate-400">
                            {n.by} • {new Date(n.at).toLocaleString("en-IN")}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <ReasonConfirmModal
                  open={Boolean(pendingAction)}
                  title={pendingAction?.title || ""}
                  description={`This action updates "${shop.name}" and writes an immutable entry to admin_audit_logs.`}
                  confirmLabel={pendingAction?.title || "Confirm"}
                  danger={pendingAction?.danger}
                  onCancel={() => setPendingAction(null)}
                  onConfirm={(reason) =>
                    pendingAction ? runAction(pendingAction.action, reason) : undefined
                  }
                />
              </>
            )}
          </div>
        );
      }}
    </AdminShell>
  );
}
