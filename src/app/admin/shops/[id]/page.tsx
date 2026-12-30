"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { DemoTag, ReasonConfirmModal, StatusPill } from "@/components/admin/AdminBadges";
import { hasPerm } from "@/lib/admin-types";
import { hasValidCoords } from "@/lib/marketplace-types";
import { ShopLocationPicker, type ShopLocationValue } from "@/components/shared/ShopLocationPicker";
import { ArrowLeft, Crown, FileText, CheckCircle2, MapPin } from "lucide-react";
import { toast } from "sonner";
import {
  SubscriptionReminderComposer,
  type ComposerPlanOption,
} from "@/components/admin/SubscriptionReminderComposer";

interface ShopDetail {
  id: string;
  name: string;
  owner_name: string;
  owner_phone: string;
  owner_email?: string | null;
  owner_password_set?: boolean;
  area: string;
  city?: string;
  pincode: string;
  address: string;
  landmark?: string;
  lat?: number | null;
  lng?: number | null;
  fssai_number: string;
  status: string;
  subscription_status: string;
  plan_type?: string;
  sub_status?: string;
  current_period_end?: string | null;
  next_payment_amount?: number;
  grace_days?: number;
  is_lifetime_access?: boolean;
  notification_credits?: number;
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
  const [savingLocation, setSavingLocation] = useState(false);
  const [plans, setPlans] = useState<ComposerPlanOption[]>([]);
  const [subDaysInput, setSubDaysInput] = useState("30");
  const [subEndDateInput, setSubEndDateInput] = useState("");
  const [subAmountInput, setSubAmountInput] = useState("499");
  const [subPlanInput, setSubPlanInput] = useState("monthly");
  const [subGraceInput, setSubGraceInput] = useState("2");
  const [subBusy, setSubBusy] = useState(false);
  const [cancelSubOpen, setCancelSubOpen] = useState(false);
  const [suspendUnpaidOpen, setSuspendUnpaidOpen] = useState(false);
  const [locationDraft, setLocationDraft] = useState<ShopLocationValue>({
    lat: null,
    lng: null,
    locationConfirmed: false,
    address: "",
    area: "",
    landmark: "",
    city: "",
    pincode: "",
    mapsUrl: "",
  });
  const [locationHydratedId, setLocationHydratedId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<{
    action: "approve" | "reject" | "request_info" | "suspend" | "reactivate";
    title: string;
    danger?: boolean;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, opsRes, plansRes] = await Promise.all([
        fetch(`/api/admin/shops?id=${encodeURIComponent(id)}`, { cache: "no-store" }),
        fetch(`/api/admin/shop-ops?shopId=${encodeURIComponent(id)}`, { cache: "no-store" }),
        fetch("/api/admin/partner-offers", { cache: "no-store" }),
      ]);
      if (plansRes.ok) {
        const pd = await plansRes.json();
        setPlans(pd.plans || []);
      }
      if (res.ok) {
        const d = await res.json();
        let s: ShopDetail | null = d.shop || null;
        if (opsRes.ok) {
          const od = await opsRes.json();
          if (s && od.shop) {
            s = {
              ...s,
              plan_type: od.shop.plan_type,
              sub_status: od.shop.sub_status,
              current_period_end: od.shop.current_period_end,
              next_payment_amount: od.shop.next_payment_amount,
              grace_days: od.shop.grace_days,
              is_lifetime_access: od.shop.is_lifetime_access,
              notification_credits: od.shop.notification_credits,
            };
          }
        }
        setShop(s);
        if (s && locationHydratedId !== s.id) {
          setSubPlanInput(s.plan_type || "monthly");
          setSubAmountInput(String(s.next_payment_amount ?? 499));
          setSubGraceInput(String(s.grace_days ?? 2));
          if (s.current_period_end) {
            const endDt = new Date(s.current_period_end);
            const left = Math.max(0, Math.ceil((endDt.getTime() - Date.now()) / 86_400_000));
            setSubDaysInput(String(left));
            if (Number.isFinite(endDt.getTime())) {
              setSubEndDateInput(endDt.toISOString().slice(0, 10));
            }
          }
          const valid = hasValidCoords(s.lat, s.lng);
          setLocationDraft({
            lat: valid ? Number(s.lat) : null,
            lng: valid ? Number(s.lng) : null,
            locationConfirmed: valid,
            address: s.address || "",
            area: s.area || "",
            landmark: s.landmark || "",
            city: s.city || "",
            pincode: s.pincode || "",
            mapsUrl: valid ? `https://www.google.com/maps?q=${Number(s.lat)},${Number(s.lng)}` : "",
          });
          setLocationHydratedId(s.id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [id, locationHydratedId]);

  const saveLocation = async () => {
    if (!locationDraft.locationConfirmed || !hasValidCoords(locationDraft.lat, locationDraft.lng)) {
      toast.error("Pin the shop's exact location before saving.");
      return;
    }
    setSavingLocation(true);
    try {
      const res = await fetch("/api/admin/shops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopId: id,
          action: "update_location",
          lat: locationDraft.lat,
          lng: locationDraft.lng,
          address: locationDraft.address.trim(),
          area: locationDraft.area.trim(),
          landmark: locationDraft.landmark.trim(),
          city: locationDraft.city.trim(),
          pincode: locationDraft.pincode.replace(/\D/g, "").slice(0, 6),
          mapsUrl: locationDraft.mapsUrl.trim(),
        }),
      });
      const d = (await res.json()) as { error?: string; shop?: ShopDetail };
      if (!res.ok) {
        toast.error(d.error || "Could not update shop location.");
        return;
      }
      if (d.shop) setShop(d.shop);
      toast.success("Shop location updated & synced to storefront.");
    } finally {
      setSavingLocation(false);
    }
  };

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

                {/* Shop Subscription Control & Direct Reminder Composer */}
                <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-amber-400/30 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                      <Crown className="h-4 w-4 text-amber-400" /> Subscription Validity &amp; Plan Control
                    </h3>
                    <div className="flex flex-wrap gap-2 text-xs">
                      <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 font-bold uppercase text-amber-200">
                        {shop.is_lifetime_access ? "LIFETIME" : (shop.sub_status || "trial").toUpperCase()}
                      </span>
                      <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-cyan-200">
                        Plan: {shop.plan_type || "free_trial"} • ₹{shop.next_payment_amount ?? 499}
                      </span>
                      <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-emerald-200">
                        Credits: {shop.notification_credits ?? 0}
                      </span>
                    </div>
                  </div>
                  {canUpdate && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-2">
                        {[7, 30, 90, 365].map((d) => (
                          <button
                            key={d}
                            type="button"
                            disabled={subBusy}
                            onClick={async () => {
                              setSubBusy(true);
                              try {
                                const r = await fetch("/api/admin/shop-ops", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ action: "extend_sub", shopId: shop.id, days: d }),
                                });
                                if (r.ok) {
                                  toast.success(`Extended +${d} days & notified shop owner!`);
                                  await load();
                                }
                              } finally {
                                setSubBusy(false);
                              }
                            }}
                            className="min-h-[38px] rounded-xl bg-emerald-600/25 px-3 text-xs font-extrabold text-emerald-200 ring-1 ring-emerald-400/30 hover:bg-emerald-600/40 cursor-pointer"
                          >
                            +{d} Days
                          </button>
                        ))}
                        <button
                          type="button"
                          disabled={subBusy}
                          onClick={async () => {
                            setSubBusy(true);
                            try {
                              const r = await fetch("/api/admin/shop-ops", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ action: "set_lifetime", shopId: shop.id }),
                              });
                              if (r.ok) {
                                toast.success("Lifetime Core Access enabled!");
                                await load();
                              }
                            } finally {
                              setSubBusy(false);
                            }
                          }}
                          className="min-h-[38px] rounded-xl bg-amber-400 px-3 text-xs font-extrabold text-[#031628] cursor-pointer"
                        >
                          Set Lifetime
                        </button>
                      </div>
                      <div className="grid gap-2.5 sm:grid-cols-6 items-end">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 mb-1">Exact End Date</label>
                          <input
                            type="date"
                            value={subEndDateInput}
                            onChange={(e) => {
                              const val = e.target.value;
                              setSubEndDateInput(val);
                              if (val) {
                                const left = Math.max(
                                  0,
                                  Math.ceil((new Date(`${val}T23:59:59+05:30`).getTime() - Date.now()) / 86_400_000)
                                );
                                setSubDaysInput(String(left));
                              }
                            }}
                            className="w-full min-h-[40px] rounded-xl bg-[#061526] px-2.5 font-mono text-xs text-white ring-1 ring-white/15"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 mb-1">Exact Days Left</label>
                          <input type="number" min={0} value={subDaysInput} onChange={(e) => setSubDaysInput(e.target.value)} className="w-full min-h-[40px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15" />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 mb-1">Plan Name</label>
                          <input value={subPlanInput} onChange={(e) => setSubPlanInput(e.target.value)} className="w-full min-h-[40px] rounded-xl bg-[#061526] px-3 text-xs text-white ring-1 ring-white/15" />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 mb-1">Next Pay ₹</label>
                          <input type="number" min={0} value={subAmountInput} onChange={(e) => setSubAmountInput(e.target.value)} className="w-full min-h-[40px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15" />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 mb-1">Grace Days</label>
                          <input type="number" min={0} value={subGraceInput} onChange={(e) => setSubGraceInput(e.target.value)} className="w-full min-h-[40px] rounded-xl bg-[#061526] px-3 font-mono text-xs text-white ring-1 ring-white/15" />
                        </div>
                        <button
                          type="button"
                          disabled={subBusy}
                          onClick={async () => {
                            setSubBusy(true);
                            try {
                              const r = await fetch("/api/admin/shop-ops", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify(
                                  subEndDateInput
                                    ? {
                                        action: "set_end_date",
                                        shopId: shop.id,
                                        endDate: subEndDateInput,
                                        planType: subPlanInput.trim() || undefined,
                                        nextPaymentAmount: Number(subAmountInput || 0),
                                        graceDays: Number(subGraceInput || 2),
                                      }
                                    : {
                                        action: "set_exact_days",
                                        shopId: shop.id,
                                        days: Number(subDaysInput || 0),
                                        planType: subPlanInput.trim() || undefined,
                                        nextPaymentAmount: Number(subAmountInput || 0),
                                        graceDays: Number(subGraceInput || 2),
                                      }
                                ),
                              });
                              if (r.ok) {
                                toast.success("Subscription date & plan updated + owner alerted!");
                                await load();
                              } else {
                                const err = (await r.json()) as { error?: string };
                                toast.error(err.error || "Could not update date.");
                              }
                            } finally {
                              setSubBusy(false);
                            }
                          }}
                          className="min-h-[40px] rounded-xl bg-cyan-500 px-4 text-xs font-extrabold text-[#061526] cursor-pointer"
                        >
                          Save Date &amp; Alert
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
                        <button
                          type="button"
                          disabled={subBusy}
                          onClick={async () => {
                            setSubBusy(true);
                            try {
                              const r = await fetch("/api/admin/shop-ops", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  action: "send_trial_over_alert",
                                  shopId: shop.id,
                                }),
                              });
                              if (r.ok) {
                                toast.success("Trial Over — Pay Premium banner & alert sent to owner!");
                                await load();
                              } else {
                                toast.error("Could not send trial-over alert.");
                              }
                            } finally {
                              setSubBusy(false);
                            }
                          }}
                          className="min-h-[40px] rounded-xl bg-amber-400 px-4 text-xs font-extrabold text-[#031628] hover:bg-amber-300 cursor-pointer"
                        >
                          🚨 Trial Over → Send Pay Premium Alert
                        </button>
                        <button
                          type="button"
                          disabled={subBusy}
                          onClick={() => setCancelSubOpen(true)}
                          className="min-h-[40px] rounded-xl bg-rose-600/25 px-4 text-xs font-extrabold text-rose-200 ring-1 ring-rose-400/40 hover:bg-rose-600/40 cursor-pointer"
                        >
                          Cancel Subscription
                        </button>
                        <button
                          type="button"
                          disabled={subBusy}
                          onClick={() => setSuspendUnpaidOpen(true)}
                          className="min-h-[40px] rounded-xl bg-rose-600 px-4 text-xs font-extrabold text-white hover:bg-rose-500 cursor-pointer"
                        >
                          Suspend Shop (Unpaid)
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {canUpdate && (
                  <SubscriptionReminderComposer
                    shops={[]}
                    plans={plans}
                    lockedShopId={shop.id}
                    lockedShopName={shop.name}
                    onSent={load}
                  />
                )}

                {/* Shop Location Editor */}
                <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-orange-400" /> Shop Location &amp; Map Pin
                    </h3>
                    {canUpdate && (
                      <button
                        type="button"
                        disabled={savingLocation}
                        onClick={() => void saveLocation()}
                        className="min-h-[42px] rounded-xl bg-emerald-600 px-4 text-xs font-extrabold text-white hover:bg-emerald-500 disabled:opacity-60 cursor-pointer"
                      >
                        {savingLocation ? "Saving..." : "Save Shop Location"}
                      </button>
                    )}
                  </div>
                  <ShopLocationPicker
                    theme="dark"
                    value={locationDraft}
                    onChange={(patch) => setLocationDraft((prev) => ({ ...prev, ...patch }))}
                    pinLabel={shop.name}
                  />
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
                    {shop.owner_email && (
                      <div className="rounded-xl bg-white/5 p-3 text-xs flex flex-wrap items-center justify-between gap-2 ring-1 ring-white/10">
                        <div>
                          <p className="text-slate-400 font-semibold">Owner Login Email</p>
                          <p className="text-white font-bold">{shop.owner_email}</p>
                        </div>
                        <Link
                          href="/admin/requests"
                          className="rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-extrabold text-[#061526] hover:bg-amber-400"
                        >
                          Change / Reset Password →
                        </Link>
                      </div>
                    )}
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
                  open={cancelSubOpen}
                  title="Cancel Shop Subscription"
                  description={`Cancels "${shop.name}" subscription and notifies the owner to pay Premium to continue.`}
                  confirmLabel="Cancel Subscription"
                  danger
                  onCancel={() => setCancelSubOpen(false)}
                  onConfirm={async (reason) => {
                    const r = await fetch("/api/admin/shop-ops", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "cancel_sub", shopId: shop.id, reason }),
                    });
                    setCancelSubOpen(false);
                    if (r.ok) {
                      toast.success("Subscription cancelled & owner notified!");
                      await load();
                    } else {
                      toast.error("Could not cancel subscription.");
                    }
                  }}
                />
                <ReasonConfirmModal
                  open={suspendUnpaidOpen}
                  title="Suspend Shop for Non-Payment"
                  description={`Immediately hides "${shop.name}" from customers, sets it Closed, and displays a Pay Premium to Reactivate banner to the owner.`}
                  confirmLabel="Suspend Shop (Unpaid)"
                  danger
                  onCancel={() => setSuspendUnpaidOpen(false)}
                  onConfirm={async (reason) => {
                    const r = await fetch("/api/admin/shop-ops", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "suspend_unpaid", shopId: shop.id, reason }),
                    });
                    setSuspendUnpaidOpen(false);
                    if (r.ok) {
                      toast.success("Shop suspended for non-payment & owner notified!");
                      await load();
                    } else {
                      toast.error("Could not suspend shop.");
                    }
                  }}
                />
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
