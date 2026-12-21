"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import type { LegalComplianceSettings, LegalDocKey, LegalLang } from "@/lib/legal-data";
import { AlertTriangle, CheckCircle2, FileText, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

type TabKey = "settings" | "documents" | "grievances" | "dpr" | "acceptances" | "consents";

export default function AdminCompliancePage() {
  const [tab, setTab] = useState<TabKey>("settings");
  const [settings, setSettings] = useState<LegalComplianceSettings | null>(null);
  const [documents, setDocuments] = useState<Array<Record<string, unknown>>>([]);
  const [acceptances, setAcceptances] = useState<Array<Record<string, unknown>>>([]);
  const [consents, setConsents] = useState<Array<Record<string, unknown>>>([]);
  const [dataRequests, setDataRequests] = useState<Array<Record<string, unknown>>>([]);
  const [grievances, setGrievances] = useState<Array<Record<string, unknown>>>([]);
  const [saving, setSaving] = useState(false);

  const [pubDocKey, setPubDocKey] = useState<LegalDocKey>("terms");
  const [pubLang, setPubLang] = useState<LegalLang>("en");
  const [pubVersion, setPubVersion] = useState("1.0.1");
  const [pubTitle, setPubTitle] = useState("Customer Terms & Conditions");
  const [pubSummary, setPubSummary] = useState("");
  const [pubContent, setPubContent] = useState("");
  const [resolveTarget, setResolveTarget] = useState<{ ticketNo: string; summary: string } | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/compliance", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setSettings(d.settings || null);
      setDocuments(d.documents || []);
      setAcceptances(d.acceptances || []);
      setConsents(d.consents || []);
      setDataRequests(d.dataRequests || []);
      setGrievances(d.grievances || []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/compliance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_settings", settings }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        toast.error(d.error || "Permission denied.");
        return;
      }
      toast.success("Legal & Compliance settings saved & audited!");
      await load();
    } finally {
      setSaving(false);
    }
  };

  const publishDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/compliance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "publish_document",
          docKey: pubDocKey,
          version: pubVersion,
          language: pubLang,
          title: pubTitle,
          plainSummary: pubSummary.split("\n").map((s) => s.trim()).filter(Boolean),
          contentMd: pubContent,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        toast.error(d.error || "Could not publish version.");
        return;
      }
      toast.success(`Published ${pubDocKey} (${pubLang}) v${pubVersion}! Users will re-accept on next action.`);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const updateGrievance = async (ticketNo: string, status: string, providedSummary?: string) => {
    if (status === "resolved" && providedSummary === undefined) {
      setResolveTarget({ ticketNo, summary: "Resolved" });
      return;
    }
    const resolutionSummary = status === "resolved" ? (providedSummary || "Resolved") : undefined;
    const res = await fetch("/api/admin/compliance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_grievance", ticketNo, status, resolutionSummary }),
    });
    if (res.ok) {
      toast.success(`Ticket ${ticketNo} marked ${status}`);
      setResolveTarget(null);
      await load();
    }
  };

  const updateDpr = async (ticketNo: string, status: string) => {
    const res = await fetch("/api/admin/compliance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_data_request", ticketNo, status }),
    });
    if (res.ok) {
      toast.success(`DPDP request ${ticketNo} updated to ${status}`);
      await load();
    }
  };

  return (
    <AdminShell
      resource="settings"
      title="Legal & Compliance"
      subtitle="VABNEX Innovations identity, versioned EN/TA policies, DPDP requests & Grievance SLAs"
    >
      {() => (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "settings", label: "Identity & Licenses" },
                { id: "documents", label: `Policy Versions (${documents.length})` },
                { id: "grievances", label: `Grievances (${grievances.length})` },
                { id: "dpr", label: `DPDP Requests (${dataRequests.length})` },
                { id: "acceptances", label: `Acceptances (${acceptances.length})` },
                { id: "consents", label: `Consent Logs (${consents.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`min-h-[42px] rounded-xl px-4 text-xs font-extrabold cursor-pointer ${
                  tab === t.id
                    ? "bg-[#031628] text-white"
                    : "bg-white text-[#031628] ring-1 ring-slate-200 hover:bg-slate-50"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === "settings" && settings && (
            <form onSubmit={saveSettings} className="rounded-2xl bg-white p-6 ring-1 ring-slate-200 space-y-4">
              <div className="flex items-center gap-2 text-[#031628] font-display text-lg font-extrabold">
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
                Business Compliance Identity (Pulled Live on All Legal Pages)
              </div>
              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                {[
                  { k: "legalEntityName" as const, label: "Legal Entity Name" },
                  { k: "platformName" as const, label: "Platform Name" },
                  { k: "registeredOfficeAddress" as const, label: "Registered Office Address" },
                  { k: "grievanceOfficerName" as const, label: "Grievance Officer Name" },
                  { k: "grievanceOfficerDesignation" as const, label: "Grievance Officer Designation" },
                  { k: "grievanceOfficerEmail" as const, label: "Grievance Officer Email" },
                  { k: "grievanceOfficerPhone" as const, label: "Grievance Officer Phone (10 digits, super_admin)" },
                  { k: "platformEscalationPhone" as const, label: "Overall Big Issue Helpline Phone (default 9363228912)" },
                  { k: "platformEscalationWhatsapp" as const, label: "Helpline WhatsApp (default 9363228912)" },
                  { k: "platformEscalationHours" as const, label: "Helpline Hours (e.g. 8:00 AM – 9:00 PM IST)" },
                  { k: "dpoEmail" as const, label: "DPO / Privacy Email" },
                  { k: "platformFssaiNo" as const, label: "Platform FSSAI Central License (blank = hidden)" },
                  { k: "platformGstin" as const, label: "Platform GSTIN (blank = hidden)" },
                  { k: "platformCin" as const, label: "Platform CIN / Reg No (blank = hidden)" },
                  { k: "governingCity" as const, label: "Governing Court City" },
                  { k: "refundBankDays" as const, label: "Refund Bank Timeline" },
                ].map((f) => (
                  <label key={f.k} className="block space-y-1">
                    <span className="font-bold text-slate-600">{f.label}</span>
                    <input
                      value={String(settings[f.k] ?? "")}
                      onChange={(e) => setSettings({ ...settings, [f.k]: e.target.value })}
                      className="w-full min-h-[42px] rounded-xl bg-slate-50 px-3 text-sm ring-1 ring-slate-200"
                    />
                  </label>
                ))}
                <label className="block space-y-1">
                  <span className="font-bold text-slate-600">Refund Claim Window (hours)</span>
                  <input
                    type="number"
                    min={1}
                    max={72}
                    value={settings.refundClaimWindowHours}
                    onChange={(e) =>
                      setSettings({ ...settings, refundClaimWindowHours: Number(e.target.value) || 2 })
                    }
                    className="w-full min-h-[42px] rounded-xl bg-slate-50 px-3 text-sm ring-1 ring-slate-200"
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[46px] rounded-xl bg-[#10B981] px-6 text-sm font-extrabold text-white cursor-pointer"
              >
                {saving ? "Saving..." : "Save Legal Identity & Audit"}
              </button>
            </form>
          )}

          {tab === "documents" && (
            <form onSubmit={publishDoc} className="rounded-2xl bg-white p-6 ring-1 ring-slate-200 space-y-4">
              <div className="flex items-center gap-2 font-display text-lg font-extrabold text-[#031628]">
                <FileText className="h-5 w-5 text-[#FC8019]" />
                Publish New Policy Version (Forces Re-Acceptance)
              </div>
              <div className="grid gap-3 sm:grid-cols-3 text-xs">
                <select
                  value={pubDocKey}
                  onChange={(e) => setPubDocKey(e.target.value as LegalDocKey)}
                  className="min-h-[42px] rounded-xl bg-slate-50 px-3 font-bold ring-1 ring-slate-200"
                >
                  <option value="terms">terms</option>
                  <option value="partner_terms">partner_terms</option>
                  <option value="privacy">privacy</option>
                  <option value="cookies">cookies</option>
                  <option value="refund_policy">refund_policy</option>
                  <option value="shipping_delivery">shipping_delivery</option>
                  <option value="food_safety">food_safety</option>
                  <option value="grievance_charter">grievance_charter</option>
                </select>
                <select
                  value={pubLang}
                  onChange={(e) => setPubLang(e.target.value as LegalLang)}
                  className="min-h-[42px] rounded-xl bg-slate-50 px-3 font-bold ring-1 ring-slate-200"
                >
                  <option value="en">English (en)</option>
                  <option value="ta">Tamil (ta)</option>
                </select>
                <input
                  value={pubVersion}
                  onChange={(e) => setPubVersion(e.target.value)}
                  placeholder="e.g. 1.1.0"
                  className="min-h-[42px] rounded-xl bg-slate-50 px-3 font-mono ring-1 ring-slate-200"
                />
              </div>
              <input
                value={pubTitle}
                onChange={(e) => setPubTitle(e.target.value)}
                placeholder="Document Title"
                className="w-full min-h-[42px] rounded-xl bg-slate-50 px-3 text-sm ring-1 ring-slate-200"
              />
              <textarea
                rows={3}
                value={pubSummary}
                onChange={(e) => setPubSummary(e.target.value)}
                placeholder="5 plain-language bullet points (one per line)"
                className="w-full rounded-xl bg-slate-50 p-3 text-xs ring-1 ring-slate-200"
              />
              <textarea
                rows={4}
                value={pubContent}
                onChange={(e) => setPubContent(e.target.value)}
                placeholder="Markdown update notes or amended policy body..."
                className="w-full rounded-xl bg-slate-50 p-3 text-xs ring-1 ring-slate-200"
              />
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] rounded-xl bg-[#031628] px-6 text-xs font-extrabold text-white cursor-pointer"
              >
                Publish New Version
              </button>
            </form>
          )}

          {tab === "grievances" && (
            <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200 space-y-3">
              {resolveTarget && (
                <div className="rounded-xl bg-emerald-50 p-4 ring-2 ring-emerald-500/40 space-y-3">
                  <p className="text-xs font-bold text-[#031628]">
                    Resolution summary for <span className="font-mono text-emerald-800">{resolveTarget.ticketNo}</span>
                  </p>
                  <input
                    type="text"
                    value={resolveTarget.summary}
                    onChange={(e) => setResolveTarget({ ...resolveTarget, summary: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl bg-white px-3 text-base sm:text-sm text-[#031628] ring-1 ring-emerald-300"
                  />
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setResolveTarget(null)} className="min-h-[44px] rounded-xl bg-white px-4 text-xs font-bold text-[#031628] ring-1 ring-slate-300 cursor-pointer">
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void updateGrievance(resolveTarget.ticketNo, "resolved", resolveTarget.summary)}
                      className="min-h-[44px] rounded-xl bg-emerald-700 px-4 text-xs font-extrabold text-white cursor-pointer"
                    >
                      Confirm Resolved
                    </button>
                  </div>
                </div>
              )}
              {grievances.length === 0 ? (
                <p className="text-sm text-slate-500">No grievance tickets submitted yet.</p>
              ) : (
                grievances.map((g) => {
                  const status = String(g.status);
                  const ackOverdue = status === "open" && new Date(String(g.ack_due_at)).getTime() < Date.now();
                  return (
                    <div key={String(g.id)} className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-extrabold text-[#031628]">{String(g.ticket_no)}</span>
                          <span className="rounded-full bg-white px-2 py-0.5 font-bold uppercase ring-1 ring-slate-200">{status}</span>
                          {ackOverdue && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 font-extrabold text-rose-800">
                              <AlertTriangle className="h-3 w-3" /> 48h ACK Overdue
                            </span>
                          )}
                        </div>
                        <div className="flex gap-1.5">
                          {status === "open" && (
                            <button
                              type="button"
                              onClick={() => void updateGrievance(String(g.ticket_no), "acknowledged")}
                              className="rounded-lg bg-amber-100 px-2.5 py-1 font-bold text-amber-900 cursor-pointer"
                            >
                              Acknowledge
                            </button>
                          )}
                          {status !== "resolved" && (
                            <button
                              type="button"
                              onClick={() => void updateGrievance(String(g.ticket_no), "resolved")}
                              className="min-h-[44px] rounded-lg bg-emerald-700 px-3 py-1 font-bold text-white cursor-pointer"
                            >
                              Mark Resolved
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-slate-700"><strong>{String(g.customer_name)}</strong> ({String(g.category)}) — {String(g.description)}</p>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === "dpr" && (
            <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200 space-y-3">
              {dataRequests.length === 0 ? (
                <p className="text-sm text-slate-500">No DPDP data principal requests yet.</p>
              ) : (
                dataRequests.map((r) => (
                  <div key={String(r.id)} className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-mono font-extrabold text-[#031628]">{String(r.ticket_no)} · {String(r.request_type)}</p>
                      <p className="text-slate-600">{String(r.details || "")}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-white px-2.5 py-0.5 font-bold ring-1 ring-slate-200">{String(r.status)}</span>
                      {r.status !== "completed" && (
                        <button
                          type="button"
                          onClick={() => void updateDpr(String(r.ticket_no), "completed")}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white cursor-pointer"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Complete
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "acceptances" && (
            <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 font-extrabold text-[#031628]">
                  <tr>
                    <th className="p-2">Doc</th>
                    <th className="p-2">Version</th>
                    <th className="p-2">Lang</th>
                    <th className="p-2">Scroll</th>
                    <th className="p-2">Duration</th>
                    <th className="p-2">18+</th>
                    <th className="p-2">Accepted At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {acceptances.map((a) => (
                    <tr key={String(a.id)}>
                      <td className="p-2 font-bold">{String(a.doc_key)}</td>
                      <td className="p-2 font-mono">{String(a.version)}</td>
                      <td className="p-2">{String(a.language)}</td>
                      <td className="p-2">{a.read_scroll_completed ? "✓" : "—"}</td>
                      <td className="p-2">{String(a.read_duration_seconds)}s</td>
                      <td className="p-2">{a.age_18_confirmed ? "Yes" : "No"}</td>
                      <td className="p-2 font-mono">{String(a.accepted_at).slice(0, 19)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "consents" && (
            <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 font-extrabold text-[#031628]">
                  <tr>
                    <th className="p-2">Device / User</th>
                    <th className="p-2">Consent Type</th>
                    <th className="p-2">Granted</th>
                    <th className="p-2">Source</th>
                    <th className="p-2">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {consents.map((c) => (
                    <tr key={String(c.id)}>
                      <td className="p-2 font-mono">{String(c.user_id || c.device_id).slice(0, 14)}…</td>
                      <td className="p-2 font-bold">{String(c.consent_type)}</td>
                      <td className="p-2">{c.granted ? "YES" : "NO"}</td>
                      <td className="p-2">{String(c.source)}</td>
                      <td className="p-2 font-mono">{String(c.created_at).slice(0, 19)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </AdminShell>
  );
}
