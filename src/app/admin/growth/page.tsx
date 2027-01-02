"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { hasPerm } from "@/lib/admin-types";
import { LEAD_STAGE_LABELS, LEAD_STAGES, type LeadStage, type ShopAcquisitionLead } from "@/lib/growth-constants";
import { Copy, MapPin, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

interface CityMetric {
  slug: string;
  name: string;
  state: string;
  launchStatus: "active" | "planned";
  registeredShops: number;
  activeShops: number;
  readiness: "live" | "supply_needed";
}

interface SalesTemplate {
  id: string;
  category: string;
  lang: string;
  title: string;
  body: string;
}

export default function AdminGrowthPage() {
  const [leads, setLeads] = useState<ShopAcquisitionLead[]>([]);
  const [stageCounts, setStageCounts] = useState<Record<string, number>>({});
  const [cityMetrics, setCityMetrics] = useState<CityMetric[]>([]);
  const [templates, setTemplates] = useState<SalesTemplate[]>([]);
  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [category, setCategory] = useState("fish");
  const [city, setCity] = useState("Coimbatore");
  const [area, setArea] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/growth", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setLeads(d.leads || []);
      setStageCounts(d.stageCounts || {});
      setCityMetrics(d.cityMetrics || []);
      setTemplates(d.templates || []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const addLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/growth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", shopName, ownerName, phone, category, city, area, notes }),
      });
      const d = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(d.error || "Could not add lead.");
        return;
      }
      toast.success("Shop lead saved.");
      setShopName("");
      setOwnerName("");
      setPhone("");
      setArea("");
      setNotes("");
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  const updateStage = async (id: string, stage: LeadStage) => {
    const res = await fetch("/api/admin/growth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_stage", id, stage }),
    });
    if (res.ok) {
      toast.success("Lead stage updated.");
      await load();
    } else {
      toast.error("Could not update lead.");
    }
  };

  const removeLead = async (id: string) => {
    const res = await fetch("/api/admin/growth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", id }),
    });
    if (res.ok) {
      toast.success("Lead removed.");
      await load();
    }
  };

  const copyTemplate = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Template copied! Send only with recipient permission.");
    } catch {
      toast.info(text);
    }
  };

  return (
    <AdminShell
      resource="shops"
      title="Growth, Shop Acquisition CRM & Tamil Nadu Expansion"
      subtitle="Real partner leads with duplicate-phone guard, manual EN/TA templates & city readiness matrix"
    >
      {({ user }) => {
        const canWrite = hasPerm(user.permissions, "shops", "create") && !user.readOnlySupport;
        return (
          <div className="space-y-6">
            <div className="grid gap-3 grid-cols-2 sm:grid-cols-4 lg:grid-cols-6">
              {(["new_lead", "contacted", "interested", "demo_scheduled", "registration_completed", "approved_partner"] as LeadStage[]).map((st) => (
                <div key={st} className="rounded-2xl bg-[#0A1929] p-3.5 ring-1 ring-white/10">
                  <p className="text-[11px] font-bold text-slate-400">{LEAD_STAGE_LABELS[st]}</p>
                  <p className="font-mono text-2xl font-extrabold text-white mt-1">{stageCounts[st] || 0}</p>
                </div>
              ))}
            </div>

            {canWrite && (
              <form onSubmit={addLead} className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
                <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <Plus className="h-4 w-4 text-cyan-300" /> Add Real Shop Lead
                </h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <input value={shopName} onChange={(e) => setShopName(e.target.value)} required placeholder="Shop Name *" className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-sm text-white ring-1 ring-white/15" />
                  <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="Owner Name" className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-sm text-white ring-1 ring-white/15" />
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} required placeholder="10-digit Mobile *" className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-sm text-white ring-1 ring-white/15" />
                  <select value={category} onChange={(e) => setCategory(e.target.value)} className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-sm text-white ring-1 ring-white/15">
                    <option value="fish">Fish &amp; Seafood</option>
                    <option value="chicken">Chicken</option>
                    <option value="mutton">Mutton</option>
                    <option value="eggs_marinades">Eggs</option>
                    <option value="multi">Multi-Category</option>
                  </select>
                  <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-sm text-white ring-1 ring-white/15" />
                  <input value={area} onChange={(e) => setArea(e.target.value)} placeholder="Locality / Area" className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-sm text-white ring-1 ring-white/15" />
                  <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes / follow-up details" className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-sm text-white ring-1 ring-white/15 lg:col-span-2" />
                </div>
                <button type="submit" disabled={submitting} className="min-h-[42px] rounded-xl bg-cyan-500 px-5 text-xs font-extrabold text-[#061526] cursor-pointer disabled:opacity-50">
                  {submitting ? "Saving…" : "Save Lead"}
                </button>
              </form>
            )}

            <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
              <h2 className="text-sm font-extrabold text-white">Shop Acquisition Pipeline ({leads.length})</h2>
              {leads.length === 0 ? (
                <p className="text-xs text-slate-400">No leads recorded yet. Add real local shop prospects above (zero demo leads seeded).</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-white/10 text-slate-400">
                      <tr>
                        <th className="py-2 pr-3">Shop</th>
                        <th className="py-2 pr-3">Phone</th>
                        <th className="py-2 pr-3">Category / City</th>
                        <th className="py-2 pr-3">Stage</th>
                        <th className="py-2">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {leads.map((l) => (
                        <tr key={l.id}>
                          <td className="py-2.5 pr-3 font-bold text-white">{l.shop_name}<span className="block text-[11px] font-normal text-slate-400">{l.owner_name || "—"}</span></td>
                          <td className="py-2.5 pr-3 font-mono text-slate-300">+91 {l.phone_10}</td>
                          <td className="py-2.5 pr-3 text-slate-300">{l.category} • {l.area ? `${l.area}, ` : ""}{l.city}</td>
                          <td className="py-2.5 pr-3">
                            <select
                              disabled={!canWrite}
                              value={l.stage}
                              onChange={(e) => void updateStage(l.id, e.target.value as LeadStage)}
                              className="min-h-[34px] rounded-lg bg-[#061526] px-2 text-[11px] font-bold text-cyan-200 ring-1 ring-white/15"
                            >
                              {LEAD_STAGES.map((st) => (
                                <option key={st} value={st}>{LEAD_STAGE_LABELS[st]}</option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2.5">
                            {canWrite && (
                              <button type="button" onClick={() => void removeLead(l.id)} aria-label="Delete lead" className="rounded-lg bg-rose-500/15 p-2 text-rose-300 hover:bg-rose-500/25 cursor-pointer">
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
                <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-cyan-300" /> Tamil Nadu City Expansion Readiness
                </h2>
                <div className="grid gap-2 sm:grid-cols-2 text-xs">
                  {cityMetrics.map((c) => (
                    <div key={c.slug} className="rounded-xl bg-[#061526] p-3 ring-1 ring-white/5 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-white">{c.name}</p>
                        <p className="text-[11px] text-slate-400">{c.activeShops} active / {c.registeredShops} reg.</p>
                      </div>
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${c.readiness === "live" ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/15 text-amber-300"}`}>
                        {c.readiness === "live" ? "LIVE" : "SUPPLY NEEDED"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
                <h2 className="text-sm font-extrabold text-white">Copy-Ready Sales Templates (EN / TA)</h2>
                <p className="text-[11px] text-slate-400">Manual sharing only — never send unsolicited automated bulk messages.</p>
                <div className="space-y-2.5">
                  {templates.map((t) => (
                    <div key={t.id} className="rounded-xl bg-[#061526] p-3 ring-1 ring-white/5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-cyan-200">{t.title} ({t.lang} • {t.category})</span>
                        <button type="button" onClick={() => void copyTemplate(t.body)} className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-white/20 cursor-pointer">
                          <Copy className="h-3 w-3" /> Copy
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">{t.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      }}
    </AdminShell>
  );
}
