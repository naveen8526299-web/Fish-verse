"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { DemoTag, ReasonConfirmModal, StatusPill } from "@/components/admin/AdminBadges";
import { hasPerm } from "@/lib/admin-types";
import { hasValidCoords } from "@/lib/marketplace-types";
import { ShopLocationPicker, type ShopLocationValue } from "@/components/shared/ShopLocationPicker";
import { ArrowLeft, FileText, CheckCircle2, MapPin } from "lucide-react";
import { toast } from "sonner";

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
      const res = await fetch(`/api/admin/shops?id=${encodeURIComponent(id)}`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        const s: ShopDetail | null = d.shop || null;
        setShop(s);
        if (s && locationHydratedId !== s.id) {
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
