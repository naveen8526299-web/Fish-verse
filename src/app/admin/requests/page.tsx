"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { ReasonConfirmModal, StatusPill } from "@/components/admin/AdminBadges";
import { hasPerm } from "@/lib/admin-types";
import { buildTelHref, buildWhatsAppHref, formatIndianPhone } from "@/lib/phone";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  ShieldCheck,
  Store,
  X,
} from "lucide-react";
import { toast } from "sonner";

interface ShopRequestRow {
  id: string;
  slug: string;
  name: string;
  owner_name: string;
  owner_phone: string;
  owner_email: string | null;
  owner_account_id: string | null;
  owner_password_set: boolean;
  owner_password_updated_at: string | null;
  area: string;
  city: string;
  pincode: string;
  address: string;
  status: string;
  fssai_number: string;
  product_count: number;
  has_valid_location: boolean;
  maps_url: string | null;
  shop_categories: string[];
  customer_care_phone: string;
  created_at_mp: string | null;
  created_at: string;
}

const STATUS_TABS = [
  { key: "pending", label: "Pending Requests" },
  { key: "info_requested", label: "Info Requested" },
  { key: "active", label: "Approved / Live" },
  { key: "rejected", label: "Rejected" },
  { key: "all", label: "All Real Shops" },
] as const;

export default function AdminShopRequestsPage() {
  const [items, setItems] = useState<ShopRequestRow[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [statusTab, setStatusTab] = useState<(typeof STATUS_TABS)[number]["key"]>("pending");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [pendingAction, setPendingAction] = useState<{
    shop: ShopRequestRow;
    action: "approve" | "reject" | "request_info" | "suspend";
    title: string;
    danger?: boolean;
  } | null>(null);

  const [resetShop, setResetShop] = useState<ShopRequestRow | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [resetReason, setResetReason] = useState("");
  const [resetSaving, setResetSaving] = useState(false);
  const [tempPasswordOnce, setTempPasswordOnce] = useState<{
    shopName: string;
    email: string;
    phone: string;
    password: string;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: "1",
        limit: "100",
        status: statusTab,
        search,
        includeDemo: "false",
      });
      const res = await fetch(`/api/admin/shops?${qs}`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setItems((d.items || []) as ShopRequestRow[]);
        setPendingCount(Number(d.pendingCount || 0));
      }
    } finally {
      setLoading(false);
    }
  }, [statusTab, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const copyText = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error(`Could not copy ${label}`);
    }
  };

  const runDecision = async (reason: string) => {
    if (!pendingAction) return;
    const res = await fetch("/api/admin/shops", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        shopId: pendingAction.shop.id,
        action: pendingAction.action,
        reason,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast.error(d.error || "Action failed");
      return;
    }
    toast.success(`${pendingAction.shop.name}: ${pendingAction.action.replace("_", " ")} done.`);
    setPendingAction(null);
    await load();
  };

  const submitPasswordReset = async (generateTemp: boolean) => {
    if (!resetShop) return;
    if (!generateTemp && newPassword.length < 8) {
      toast.error("Enter at least 8 characters with letters and numbers.");
      return;
    }
    setResetSaving(true);
    try {
      const res = await fetch("/api/admin/shops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopId: resetShop.id,
          action: "reset_owner_password",
          generateTemp,
          ...(generateTemp ? {} : { newPassword }),
          reason: resetReason.trim() || "Super Admin reset owner login password",
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || "Could not reset password.");
        return;
      }
      if (generateTemp && d.tempPassword) {
        setTempPasswordOnce({
          shopName: resetShop.name,
          email: d.ownerEmail || resetShop.owner_email || "",
          phone: resetShop.owner_phone,
          password: String(d.tempPassword),
        });
      }
      toast.success(`Password updated for ${d.ownerEmail || resetShop.name}.`);
      setResetShop(null);
      setNewPassword("");
      setResetReason("");
      await load();
    } finally {
      setResetSaving(false);
    }
  };

  return (
    <AdminShell
      resource="shops"
      title="Shop Registration Requests"
      subtitle="Verify new partner registrations, inspect owner email/Gmail ID, reset forgotten passwords securely, and approve shops for public launch"
    >
      {({ user }) => {
        const canUpdate = hasPerm(user.permissions, "shops", "update") && !user.readOnlySupport;
        return (
          <div className="space-y-4">
            {/* Security Transparency Notice */}
            <div className="rounded-2xl bg-cyan-500/10 p-4 ring-1 ring-cyan-400/30 text-sm text-cyan-100 flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-cyan-300 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold text-white">
                  Password Security Protection Enabled
                </p>
                <p className="text-xs text-cyan-100/90">
                  Existing shop passwords are stored as one-way encrypted{" "}
                  <code className="rounded bg-black/30 px-1">scrypt</code> hashes, so
                  plaintext passwords are <strong>never</strong> stored or displayed.
                  Use <strong>Change / Reset Password</strong> anytime to set a new
                  password or generate a one-time temporary password (every reset is
                  audit-logged without storing the password).
                </p>
              </div>
            </div>

            {/* One-time generated temp password banner */}
            {tempPasswordOnce && (
              <div className="rounded-2xl bg-emerald-500/15 p-4 ring-1 ring-emerald-400/40 space-y-2.5 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-extrabold text-emerald-200">
                      Temporary Password Created (Shown ONCE Only!)
                    </p>
                    <p className="text-xs text-emerald-100/90">
                      {tempPasswordOnce.shopName} — {tempPasswordOnce.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Close temporary password notice"
                    onClick={() => setTempPasswordOnce(null)}
                    className="min-h-[36px] min-w-[36px] rounded-lg bg-white/10 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="rounded-xl bg-[#031628] px-4 py-2 font-mono text-base font-extrabold text-emerald-300 ring-1 ring-emerald-400/30 select-all">
                    {tempPasswordOnce.password}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText("Temporary password", tempPasswordOnce.password)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 text-xs font-extrabold text-[#031628] cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy Password
                  </button>
                  {buildWhatsAppHref(tempPasswordOnce.phone) && (
                    <a
                      href={buildWhatsAppHref(
                        tempPasswordOnce.phone,
                        `Hello ${tempPasswordOnce.shopName}, your FissoFish Partner login (${tempPasswordOnce.email}) password was reset by Admin.\nTemporary password: ${tempPasswordOnce.password}\nSign in at https://fissofish.in/partner/login and change it after login.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white/10 px-3.5 text-xs font-bold text-white hover:bg-white/20"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-emerald-300" />
                      Send via WhatsApp
                    </a>
                  )}
                </div>
                <p className="text-[11px] text-amber-200 font-semibold">
                  Close this box once shared. This password is not saved in plaintext and
                  cannot be viewed again.
                </p>
              </div>
            )}

            {/* Tabs + Search + Refresh */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {STATUS_TABS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setStatusTab(t.key)}
                    className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold cursor-pointer ${
                      statusTab === t.key
                        ? "bg-cyan-500 text-[#061526]"
                        : "bg-white/5 text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    <span>{t.label}</span>
                    {t.key === "pending" && pendingCount > 0 && (
                      <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-[#061526]">
                        {pendingCount}
                      </span>
                    )}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search shop, area, pincode..."
                  className="flex-1 sm:w-56 min-h-[42px] rounded-xl bg-[#0A1929] px-3 text-xs text-white ring-1 ring-white/15"
                />
                <button
                  type="button"
                  onClick={() => void load()}
                  aria-label="Refresh requests"
                  className="min-h-[42px] min-w-[42px] rounded-xl bg-white/10 text-white flex items-center justify-center hover:bg-white/15 cursor-pointer"
                >
                  <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                </button>
              </div>
            </div>

            {/* Cards List */}
            {loading ? (
              <div className="rounded-2xl bg-[#0A1929] p-10 text-center text-sm text-slate-400 ring-1 ring-white/10">
                Loading shop registration requests...
              </div>
            ) : items.length === 0 ? (
              <div className="rounded-2xl bg-[#0A1929] p-10 text-center space-y-2 ring-1 ring-white/10">
                <Store className="h-8 w-8 text-slate-500 mx-auto" />
                <p className="font-display text-base font-bold text-white">
                  No shops in &ldquo;{STATUS_TABS.find((t) => t.key === statusTab)?.label}&rdquo;
                </p>
                <p className="text-xs text-slate-400">
                  New partner sign-ups submitted at fissofish.in/partner appear here
                  automatically.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {items.map((shop) => {
                  const telHref = buildTelHref(shop.owner_phone || shop.customer_care_phone);
                  const waHref = buildWhatsAppHref(
                    shop.owner_phone || shop.customer_care_phone,
                    `Hello ${shop.owner_name || shop.name}, calling from FissoFish Admin regarding your shop registration.`
                  );
                  const checklist = [
                    { ok: Boolean(shop.owner_email), label: "Email / Gmail" },
                    { ok: Boolean(shop.owner_phone), label: "Phone" },
                    { ok: shop.has_valid_location, label: "Map Pin" },
                    { ok: shop.product_count > 0, label: `Items (${shop.product_count})` },
                    { ok: Boolean(shop.fssai_number?.trim()), label: "FSSAI" },
                  ];
                  return (
                    <article
                      key={shop.id}
                      className="rounded-2xl bg-[#0A1929] p-4 sm:p-5 ring-1 ring-white/10 space-y-4"
                    >
                      {/* Header */}
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-display text-lg font-extrabold text-white">
                              {shop.name}
                            </h2>
                            <StatusPill status={shop.status} />
                            {shop.shop_categories.map((cat) => (
                              <span
                                key={cat}
                                className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-cyan-200"
                              >
                                {cat}
                              </span>
                            ))}
                          </div>
                          <p className="text-xs text-slate-300">
                            Owner: <strong className="text-white">{shop.owner_name || shop.name}</strong>
                            {shop.created_at_mp && (
                              <>
                                {" "}• Registered{" "}
                                {new Date(shop.created_at_mp).toLocaleString("en-IN", {
                                  dateStyle: "medium",
                                  timeStyle: "short",
                                })}
                              </>
                            )}
                          </p>
                        </div>
                        <Link
                          href={`/admin/shops/${encodeURIComponent(shop.id)}`}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-bold text-white hover:bg-white/15"
                        >
                          Full Details <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </div>

                      {/* Login Credentials & Contact Grid */}
                      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                        {/* Owner Email / Gmail */}
                        <div className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10 space-y-1.5">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                            <Mail className="h-3.5 w-3.5 text-cyan-300" /> Login Email / Gmail ID
                          </p>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-white break-all">
                              {shop.owner_email || "No owner login linked"}
                            </span>
                            {shop.owner_email && (
                              <button
                                type="button"
                                aria-label="Copy owner email"
                                onClick={() => copyText("Email", shop.owner_email!)}
                                className="min-h-[34px] min-w-[34px] shrink-0 rounded-lg bg-white/10 flex items-center justify-center text-cyan-200 hover:bg-white/20 cursor-pointer"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Password Status + Reset */}
                        <div className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10 space-y-1.5">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                            <KeyRound className="h-3.5 w-3.5 text-amber-300" /> Shop Login Password
                          </p>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-emerald-300">
                              {shop.owner_password_set
                                ? "Encrypted (scrypt) — hidden"
                                : "Not set"}
                            </span>
                            {canUpdate && shop.owner_account_id && (
                              <button
                                type="button"
                                onClick={() => {
                                  setResetShop(shop);
                                  setNewPassword("");
                                  setResetReason("");
                                  setShowPassword(false);
                                }}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-amber-500 px-3 text-xs font-extrabold text-[#061526] hover:bg-amber-400 cursor-pointer"
                              >
                                <KeyRound className="h-3 w-3" /> Change / Reset
                              </button>
                            )}
                          </div>
                          {shop.owner_password_updated_at && (
                            <p className="text-[10px] text-slate-400">
                              Last reset:{" "}
                              {new Date(shop.owner_password_updated_at).toLocaleString("en-IN")}
                            </p>
                          )}
                        </div>

                        {/* Phone + Maps */}
                        <div className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10 space-y-1.5">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-emerald-300" /> Phone &amp; Location
                          </p>
                          <p className="text-xs text-white font-semibold">
                            {formatIndianPhone(shop.owner_phone) || "No phone"}
                            {shop.area || shop.pincode
                              ? ` • ${[shop.area, shop.pincode].filter(Boolean).join(" ")}`
                              : ""}
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {telHref && (
                              <a
                                href={telHref}
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-white/10 px-2.5 text-[11px] font-bold text-white hover:bg-white/20"
                              >
                                <Phone className="h-3 w-3" /> Call
                              </a>
                            )}
                            {waHref && (
                              <a
                                href={waHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/30"
                              >
                                <MessageCircle className="h-3 w-3" /> WhatsApp
                              </a>
                            )}
                            {shop.maps_url && (
                              <a
                                href={shop.maps_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-cyan-500/20 px-2.5 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/30"
                              >
                                <MapPin className="h-3 w-3" /> Maps Pin
                              </a>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Real-Public Launch Readiness Checklist */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                          Launch Check:
                        </span>
                        {checklist.map((item) => (
                          <span
                            key={item.label}
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                              item.ok
                                ? "bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/30"
                                : "bg-amber-500/15 text-amber-200 ring-1 ring-amber-400/30"
                            }`}
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            {item.label}
                          </span>
                        ))}
                      </div>

                      {/* Actions */}
                      {canUpdate && (
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
                          {shop.status !== "active" && (
                            <button
                              type="button"
                              onClick={() =>
                                setPendingAction({
                                  shop,
                                  action: "approve",
                                  title: `Approve ${shop.name} for public storefront`,
                                })
                              }
                              className="min-h-[42px] rounded-xl bg-emerald-500 px-4 text-xs font-extrabold text-[#061526] hover:bg-emerald-400 cursor-pointer"
                            >
                              Approve &amp; Go Live
                            </button>
                          )}
                          {shop.status !== "info_requested" && shop.status !== "active" && (
                            <button
                              type="button"
                              onClick={() =>
                                setPendingAction({
                                  shop,
                                  action: "request_info",
                                  title: `Request more info from ${shop.name}`,
                                })
                              }
                              className="min-h-[42px] rounded-xl bg-amber-500/20 px-4 text-xs font-bold text-amber-200 ring-1 ring-amber-400/30 cursor-pointer"
                            >
                              Request Info
                            </button>
                          )}
                          {shop.status !== "rejected" && shop.status !== "active" && (
                            <button
                              type="button"
                              onClick={() =>
                                setPendingAction({
                                  shop,
                                  action: "reject",
                                  title: `Reject registration for ${shop.name}`,
                                  danger: true,
                                })
                              }
                              className="min-h-[42px] rounded-xl bg-rose-500/20 px-4 text-xs font-bold text-rose-200 ring-1 ring-rose-400/30 cursor-pointer"
                            >
                              Reject
                            </button>
                          )}
                          {shop.status === "active" && (
                            <button
                              type="button"
                              onClick={() =>
                                setPendingAction({
                                  shop,
                                  action: "suspend",
                                  title: `Suspend ${shop.name}`,
                                  danger: true,
                                })
                              }
                              className="min-h-[42px] rounded-xl bg-rose-500/15 px-4 text-xs font-bold text-rose-200 ring-1 ring-rose-400/30 cursor-pointer"
                            >
                              Suspend Shop
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            {/* Approval / Reject / Info Reason Modal */}
            <ReasonConfirmModal
              open={Boolean(pendingAction)}
              title={pendingAction?.title || ""}
              description="This change syncs immediately to the live marketplace and writes an audit log entry."
              confirmLabel={pendingAction?.title || "Confirm"}
              danger={pendingAction?.danger}
              onCancel={() => setPendingAction(null)}
              onConfirm={runDecision}
            />

            {/* Change / Reset Shop Owner Password Modal */}
            {resetShop && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Reset shop owner password"
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
              >
                <div className="w-full max-w-md rounded-3xl bg-[#0A1929] p-5 ring-1 ring-white/15 space-y-4 text-white">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-extrabold">
                        Change Owner Password
                      </h3>
                      <p className="text-xs text-slate-300 mt-0.5">
                        {resetShop.name} •{" "}
                        <span className="text-cyan-200">{resetShop.owner_email}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Close password reset modal"
                      onClick={() => setResetShop(null)}
                      className="min-h-[40px] min-w-[40px] rounded-xl bg-white/10 flex items-center justify-center cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-300">
                      Set New Password (min 8 chars, letters + numbers)
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Enter strong password..."
                        className="w-full min-h-[48px] rounded-xl bg-[#031628] pl-3.5 pr-12 text-sm text-white ring-1 ring-white/20"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        onClick={() => setShowPassword((p) => !p)}
                        className="absolute right-1.5 top-1.5 min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-300 hover:bg-white/10 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-300">
                      Reason (saved in Audit Log, never password)
                    </label>
                    <input
                      value={resetReason}
                      onChange={(e) => setResetReason(e.target.value)}
                      placeholder="e.g. Owner forgot password & verified via phone"
                      className="w-full min-h-[44px] rounded-xl bg-[#031628] px-3.5 text-xs text-white ring-1 ring-white/15"
                    />
                  </div>

                  <div className="flex flex-col gap-2 pt-1">
                    <button
                      type="button"
                      disabled={resetSaving || newPassword.length < 8}
                      onClick={() => void submitPasswordReset(false)}
                      className="w-full min-h-[48px] rounded-xl bg-amber-500 text-sm font-extrabold text-[#061526] hover:bg-amber-400 disabled:opacity-40 cursor-pointer"
                    >
                      {resetSaving ? "Saving..." : "Save New Password"}
                    </button>
                    <button
                      type="button"
                      disabled={resetSaving}
                      onClick={() => void submitPasswordReset(true)}
                      className="w-full min-h-[46px] rounded-xl bg-cyan-500/20 text-xs font-extrabold text-cyan-200 ring-1 ring-cyan-400/35 hover:bg-cyan-500/30 disabled:opacity-40 cursor-pointer"
                    >
                      Auto-Generate Strong Temp Password (Shown Once)
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      }}
    </AdminShell>
  );
}
