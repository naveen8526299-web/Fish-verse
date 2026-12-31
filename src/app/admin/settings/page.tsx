"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  ADMIN_ROLES,
  ADMIN_ROLE_LABELS,
  type AdminRole,
  type RolePermission,
} from "@/lib/admin-types";
import { Mail, UserPlus } from "lucide-react";
import { toast } from "sonner";

interface AdminUserRow {
  id: string;
  email: string;
  full_name: string;
  role: AdminRole;
  active: boolean;
  totp_enabled: boolean;
}

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<Record<string, Record<string, unknown>>>({});
  const [perms, setPerms] = useState<RolePermission[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserRow[]>([]);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [newPass, setNewPass] = useState("");
  const [newRole, setNewRole] = useState<AdminRole>("ops_manager");
  const [editingCommission, setEditingCommission] = useState<string | null>(null);
  const [editingPlatformFee, setEditingPlatformFee] = useState<string | null>(null);
  const [emailDiag, setEmailDiag] = useState<{
    resend?: { configured: boolean; fromDomain: string; isSandboxSender: boolean };
    dns?: { checkedDomain: string; dkimFound: boolean; spfTxtFound: boolean; spfMxFound: boolean; dmarcFound: boolean };
  } | null>(null);
  const [testEmailTo, setTestEmailTo] = useState("");
  const [testEmailBusy, setTestEmailBusy] = useState(false);
  const [testEmailResult, setTestEmailResult] = useState<{ ok?: boolean; error?: string; status?: number } | null>(null);

  const load = useCallback(async () => {
    const [res, emRes] = await Promise.all([
      fetch("/api/admin/settings", { cache: "no-store" }),
      fetch("/api/admin/test-email", { cache: "no-store" }),
    ]);
    if (res.ok) {
      const d = await res.json();
      setSettings(d.settings || {});
      setPerms(d.permissions || []);
      setAdminUsers(d.adminUsers || []);
      setIsSuperAdmin(Boolean(d.isSuperAdmin));
    }
    if (emRes.ok) {
      setEmailDiag(await emRes.json());
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const saveSetting = async (key: string, value: unknown) => {
    const res = await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save_setting", key, value }),
    });
    if (res.ok) {
      toast.success(`Saved setting "${key}" & audited.`);
      await load();
    } else {
      const e = (await res.json()) as { error?: string };
      toast.error(e.error || "Permission denied.");
    }
  };

  const togglePerm = async (
    role: AdminRole,
    resource: string,
    field: "can_view" | "can_create" | "can_update" | "can_delete" | "can_export" | "can_unmask_pii",
    checked: boolean
  ) => {
    const res = await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_permission", role, resource, field, checked }),
    });
    if (res.ok) {
      toast.success("Permission updated & audited.");
      await load();
    } else {
      const e = (await res.json()) as { error?: string };
      toast.error(e.error || "Only super_admin can edit permissions.");
    }
  };

  const createAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_admin",
        email: newEmail,
        fullName: newName,
        password: newPass,
        role: newRole,
      }),
    });
    if (res.ok) {
      setNewEmail("");
      setNewName("");
      setNewPass("");
      toast.success("Admin created. They must complete TOTP 2FA on first login.");
      await load();
    } else {
      const err = (await res.json()) as { error?: string };
      toast.error(err.error || "Could not create admin.");
    }
  };

  const flags = (settings.feature_flags as Record<string, boolean>) || {};
  const maint = (settings.maintenance_mode as { enabled?: boolean; bannerMessage?: string }) || {};
  const fees = (settings.platform_fees as { globalCommissionPct?: number; customerPlatformFeeInr?: number }) || {};

  return (
    <AdminShell
      resource="settings"
      title="Platform Settings & RBAC Matrix"
      subtitle="Fees, feature flags, maintenance mode, Super Admin user management & editable role permissions"
    >
      {({ user }) => (
        <div className="space-y-6">
          {/* Email / Resend & OTP Diagnostic Card */}
          <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-amber-400/30 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                <Mail className="h-4 w-4 text-amber-400" /> Email / Resend &amp; OTP Diagnostics
              </h2>
              {emailDiag?.resend && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    emailDiag.resend.configured && !emailDiag.resend.isSandboxSender
                      ? "bg-emerald-500/20 text-emerald-200"
                      : "bg-amber-500/20 text-amber-200"
                  }`}
                >
                  {emailDiag.resend.isSandboxSender
                    ? "Sandbox Sender (onboarding@resend.dev)"
                    : `Sender Domain: ${emailDiag.resend.fromDomain}`}
                </span>
              )}
            </div>
            {emailDiag?.dns && (
              <div className="flex flex-wrap gap-2 text-[11px] font-mono">
                {[
                  { label: `DKIM (resend._domainkey.${emailDiag.dns.checkedDomain})`, ok: emailDiag.dns.dkimFound },
                  { label: `SPF TXT (send.${emailDiag.dns.checkedDomain})`, ok: emailDiag.dns.spfTxtFound },
                  { label: `SPF MX (send.${emailDiag.dns.checkedDomain})`, ok: emailDiag.dns.spfMxFound },
                  { label: `DMARC (_dmarc.${emailDiag.dns.checkedDomain})`, ok: emailDiag.dns.dmarcFound },
                ].map((c) => (
                  <span
                    key={c.label}
                    className={`rounded-lg px-2.5 py-1 font-bold ${
                      c.ok ? "bg-emerald-500/20 text-emerald-200" : "bg-rose-500/20 text-rose-200"
                    }`}
                  >
                    {c.ok ? "✓" : "✗"} {c.label}
                  </span>
                ))}
              </div>
            )}
            {!user.readOnlySupport && (
              <div className="flex flex-wrap gap-2">
                <input
                  type="email"
                  value={testEmailTo}
                  onChange={(e) => setTestEmailTo(e.target.value)}
                  placeholder="Enter any email to test Resend delivery..."
                  className="flex-1 min-w-[220px] min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs text-white ring-1 ring-white/15"
                />
                <button
                  type="button"
                  disabled={testEmailBusy}
                  onClick={async () => {
                    setTestEmailBusy(true);
                    setTestEmailResult(null);
                    try {
                      const r = await fetch("/api/admin/test-email", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ to: testEmailTo.trim() || user.email }),
                      });
                      const d = await r.json();
                      setTestEmailResult(d);
                      if (d.dns || d.resend) setEmailDiag({ dns: d.dns, resend: d.resend });
                      if (d.ok) toast.success("Test email sent via Resend!");
                      else toast.error(d.error || "Resend delivery failed.");
                    } finally {
                      setTestEmailBusy(false);
                    }
                  }}
                  className="min-h-[42px] rounded-xl bg-amber-400 px-4 text-xs font-extrabold text-[#031628] hover:bg-amber-300 disabled:opacity-55 cursor-pointer"
                >
                  {testEmailBusy ? "Testing..." : "Send Test Email"}
                </button>
              </div>
            )}
            {testEmailResult && (
              <p
                className={`rounded-xl px-3 py-2 text-xs font-bold ${
                  testEmailResult.ok
                    ? "bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/30"
                    : "bg-rose-500/15 text-rose-200 ring-1 ring-rose-400/30"
                }`}
              >
                {testEmailResult.ok
                  ? "Resend test email delivered cleanly!"
                  : `HTTP ${testEmailResult.status ?? "?"}: ${testEmailResult.error || "Delivery failed."}`}
              </p>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Fees */}
            <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
              <h2 className="text-sm font-bold text-white">Platform Fees &amp; Commission</h2>
              <p className="text-xs text-slate-400">
                Global Commission: <strong className="text-cyan-300 font-mono">{fees.globalCommissionPct ?? 8}%</strong> •
                Customer Platform Fee: <strong className="text-cyan-300 font-mono">₹{fees.customerPlatformFeeInr ?? 6}</strong>
              </p>
              {!user.readOnlySupport && editingCommission === null && editingPlatformFee === null && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingCommission(String(fees.globalCommissionPct ?? 8))}
                    className="min-h-[44px] rounded-xl bg-white/10 px-4 text-xs font-bold text-white cursor-pointer"
                  >
                    Edit Commission %
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingPlatformFee(String(fees.customerPlatformFeeInr ?? 6))}
                    className="min-h-[44px] rounded-xl bg-white/10 px-4 text-xs font-bold text-white cursor-pointer"
                  >
                    Edit Platform Fee (₹)
                  </button>
                </div>
              )}
              {!user.readOnlySupport && editingPlatformFee !== null && (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={editingPlatformFee}
                    onChange={(e) => setEditingPlatformFee(e.target.value)}
                    className="w-28 min-h-[44px] rounded-xl bg-[#061526] px-3 text-base sm:text-sm font-mono text-white ring-1 ring-cyan-400/40"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = Number(editingPlatformFee);
                      if (Number.isFinite(val) && val >= 0 && val <= 200) {
                        void saveSetting("platform_fees", { ...fees, customerPlatformFeeInr: val });
                      }
                      setEditingPlatformFee(null);
                    }}
                    className="min-h-[44px] rounded-xl bg-cyan-600 px-4 text-xs font-extrabold text-white cursor-pointer"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingPlatformFee(null)}
                    className="min-h-[44px] rounded-xl bg-white/10 px-3 text-xs font-bold text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
              {!user.readOnlySupport && editingCommission !== null && (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step="0.5"
                    value={editingCommission}
                    onChange={(e) => setEditingCommission(e.target.value)}
                    className="w-28 min-h-[44px] rounded-xl bg-[#061526] px-3 text-base sm:text-sm font-mono text-white ring-1 ring-cyan-400/40"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = Number(editingCommission);
                      if (Number.isFinite(val) && val >= 0 && val <= 50) {
                        void saveSetting("platform_fees", { ...fees, globalCommissionPct: val });
                      }
                      setEditingCommission(null);
                    }}
                    className="min-h-[44px] rounded-xl bg-cyan-600 px-4 text-xs font-extrabold text-white cursor-pointer"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingCommission(null)}
                    className="min-h-[44px] rounded-xl bg-white/10 px-3 text-xs font-bold text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            {/* Maintenance Mode */}
            <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
              <h2 className="text-sm font-bold text-white">Maintenance Mode (/admin excluded)</h2>
              <p className="text-xs text-slate-400">{maint.bannerMessage || "Normal operation"}</p>
              {!user.readOnlySupport && (
                <button
                  type="button"
                  onClick={() =>
                    void saveSetting("maintenance_mode", {
                      ...maint,
                      enabled: !maint.enabled,
                    })
                  }
                  className={`min-h-[40px] rounded-xl px-4 text-xs font-bold text-white cursor-pointer ${
                    maint.enabled ? "bg-rose-600" : "bg-emerald-600"
                  }`}
                >
                  {maint.enabled ? "Maintenance ON (Click to Turn Off)" : "System Live (Enable Maintenance)"}
                </button>
              )}
            </div>
          </div>

          {/* Feature Flags */}
          <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
            <h2 className="text-sm font-bold text-white">Feature Flags</h2>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(flags).map(([k, v]) => (
                <label
                  key={k}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#061526] p-3 text-xs font-semibold text-slate-200 ring-1 ring-white/10 cursor-pointer"
                >
                  <span className="truncate">{k}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(v)}
                    disabled={user.readOnlySupport}
                    onChange={(e) => void saveSetting("feature_flags", { ...flags, [k]: e.target.checked })}
                    className="h-4 w-4 accent-cyan-400"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Super Admin: Admin Users Manager */}
          {isSuperAdmin && (
            <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-cyan-400/30 space-y-4">
              <h2 className="text-base font-bold text-white">Admin Accounts (Super Admin Only)</h2>
              <form onSubmit={createAdmin} className="grid gap-2.5 sm:grid-cols-5">
                <input required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Full Name" className="min-h-[40px] rounded-xl bg-[#061526] px-3 text-xs text-white ring-1 ring-white/15" />
                <input required type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="Email" className="min-h-[40px] rounded-xl bg-[#061526] px-3 text-xs text-white ring-1 ring-white/15" />
                <input required minLength={8} type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} placeholder="Temp Password (8+)" className="min-h-[40px] rounded-xl bg-[#061526] px-3 text-xs text-white ring-1 ring-white/15" />
                <select aria-label="Role" value={newRole} onChange={(e) => setNewRole(e.target.value as AdminRole)} className="min-h-[40px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15">
                  {ADMIN_ROLES.map((r) => (
                    <option key={r} value={r}>{ADMIN_ROLE_LABELS[r]}</option>
                  ))}
                </select>
                <button type="submit" className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-cyan-500 text-xs font-extrabold text-[#061526] cursor-pointer">
                  <UserPlus className="h-4 w-4" /> Create Admin
                </button>
              </form>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                    <tr><th className="py-2 pr-4">Name</th><th className="py-2 pr-4">Email</th><th className="py-2 pr-4">Role</th><th className="py-2 pr-4">2FA</th><th className="py-2">Active</th></tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {adminUsers.map((a) => (
                      <tr key={a.id}>
                        <td className="py-2.5 pr-4 font-bold text-white">{a.full_name}</td>
                        <td className="py-2.5 pr-4 font-mono">{a.email}</td>
                        <td className="py-2.5 pr-4">
                          <select
                            aria-label={`Role for ${a.email}`}
                            value={a.role}
                            disabled={a.id === user.id}
                            onChange={async (e) => {
                              const nextRole = e.target.value as AdminRole;
                              const res = await fetch("/api/admin/settings", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ action: "update_admin_role", userId: a.id, role: nextRole }),
                              });
                              if (res.ok) {
                                toast.success("Role updated & audited.");
                                await load();
                              } else {
                                const err = (await res.json()) as { error?: string };
                                toast.error(err.error || "Could not update role.");
                              }
                            }}
                            className="min-h-[34px] rounded-lg bg-[#061526] px-2 text-xs font-bold text-cyan-200 ring-1 ring-white/15 disabled:opacity-60"
                          >
                            {ADMIN_ROLES.map((r) => (
                              <option key={r} value={r}>{ADMIN_ROLE_LABELS[r]}</option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 pr-4">{a.totp_enabled ? "AAL2 Ready" : "Setup Pending"}</td>
                        <td className="py-2.5">
                          <div className="flex items-center gap-2">
                            <span className={a.active ? "text-emerald-300 font-bold" : "text-rose-300 font-bold"}>
                              {a.active ? "Active" : "Deactivated"}
                            </span>
                            {a.id !== user.id && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await fetch("/api/admin/settings", {
                                    method: "POST",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({ action: "toggle_admin_active", userId: a.id, active: !a.active }),
                                  });
                                  if (res.ok) {
                                    toast.success(a.active ? "Admin deactivated & sessions revoked." : "Admin reactivated.");
                                    await load();
                                  } else {
                                    const err = (await res.json()) as { error?: string };
                                    toast.error(err.error || "Action blocked.");
                                  }
                                }}
                                className={`rounded-lg px-2.5 py-1 text-[10px] font-bold cursor-pointer ${
                                  a.active ? "bg-rose-600/30 text-rose-200" : "bg-emerald-600/30 text-emerald-200"
                                }`}
                              >
                                {a.active ? "Deactivate" : "Activate"}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Permissions Matrix */}
          <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-white">
                Role Permissions Matrix {isSuperAdmin ? "(Editable)" : "(Read-only)"}
              </h2>
              <select
                aria-label="Filter permissions by role"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="min-h-[38px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15"
              >
                <option value="all">All 6 Roles</option>
                {ADMIN_ROLES.map((r) => (
                  <option key={r} value={r}>{ADMIN_ROLE_LABELS[r]}</option>
                ))}
              </select>
            </div>
            <table className="w-full text-left text-[11px]">
              <thead className="border-b border-white/10 uppercase text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2 pr-3">Resource</th>
                  <th className="py-2 px-2">View</th>
                  <th className="py-2 px-2">Create</th>
                  <th className="py-2 px-2">Update</th>
                  <th className="py-2 px-2">Delete</th>
                  <th className="py-2 px-2">Export</th>
                  <th className="py-2 px-2">Unmask PII</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {perms
                  .filter((p) => roleFilter === "all" || p.role === roleFilter)
                  .map((p) => (
                  <tr key={`${p.role}:${p.resource}`}>
                    <td className="py-1.5 pr-3 font-bold text-cyan-200">{p.role}</td>
                    <td className="py-1.5 pr-3 font-mono text-slate-200">{p.resource}</td>
                    {(["can_view", "can_create", "can_update", "can_delete", "can_export", "can_unmask_pii"] as const).map((field) => (
                      <td key={field} className="py-1.5 px-2">
                        <input
                          type="checkbox"
                          checked={p[field]}
                          disabled={!isSuperAdmin || user.readOnlySupport}
                          aria-label={`${p.role} ${p.resource} ${field}`}
                          onChange={(e) => void togglePerm(p.role, p.resource, field, e.target.checked)}
                          className="h-3.5 w-3.5 accent-cyan-400"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-2xl bg-[#031628] border border-cyan-500/30 p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-white">Legal &amp; Compliance (DPDP 2023 · Consumer E-Commerce Rules)</h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Edit VABNEX Innovations identity, platform FSSAI/GSTIN/CIN, publish EN/TA policy versions, and manage Grievance &amp; DPDP queues.
              </p>
            </div>
            <a
              href="/admin/compliance"
              className="inline-flex min-h-[40px] items-center rounded-xl bg-emerald-500 px-4 text-xs font-extrabold text-[#031628] hover:bg-emerald-400"
            >
              Open Legal &amp; Compliance →
            </a>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
