"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminDataTable } from "@/components/admin/AdminDataTable";
import { DemoTag, StatusPill } from "@/components/admin/AdminBadges";
import { hasPerm } from "@/lib/admin-types";
import { CheckCircle2, XCircle, Plus } from "lucide-react";
import { toast } from "sonner";

interface CatItem {
  id: string;
  name_en: string;
  name_ta: string;
  category: string;
  photo_url: string;
  net_yield_pct: number;
  protein_g: number;
  calories: number;
  omega3_g: number;
  nutrition_source: string;
  nutrition_verified_date: string;
  approval_status: string;
  submitted_by_shop_name?: string;
  is_demo: boolean;
}

export default function AdminCataloguePage() {
  const [items, setItems] = useState<CatItem[]>([]);
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [newEn, setNewEn] = useState("");
  const [newTa, setNewTa] = useState("");
  const [newCat, setNewCat] = useState("Sea");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ status, search });
      const res = await fetch(`/api/admin/catalogue?${qs}`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setItems(d.items || []);
      }
    } finally {
      setLoading(false);
    }
  }, [status, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (id: string, action: "approve" | "reject") => {
    const res = await fetch("/api/admin/catalogue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action, reason: action === "reject" ? "Needs clearer photo" : "Approved" }),
    });
    if (!res.ok) {
      const e = (await res.json()) as { error?: string };
      toast.error(e.error || "Action failed.");
      return;
    }
    toast.success(`Catalogue item ${action}d & audited.`);
    await load();
  };

  const addMasterItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/catalogue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create", name_en: newEn, name_ta: newTa, category: newCat }),
    });
    if (res.ok) {
      setNewEn("");
      setNewTa("");
      toast.success("Added to shared Fisso fish library.");
      await load();
    } else {
      const err = (await res.json()) as { error?: string };
      toast.error(err.error || "Could not create item.");
    }
  };

  return (
    <AdminShell
      resource="catalogue"
      title="Master Fish Catalogue"
      subtitle="Shared English/Tamil library, IFCT nutrition facts & shop submission approval queue"
    >
      {({ user }) => {
        const canWrite = hasPerm(user.permissions, "catalogue", "update") && !user.readOnlySupport;

        return (
          <div className="space-y-6">
            {canWrite && (
              <form
                onSubmit={addMasterItem}
                className="flex flex-wrap items-end gap-3 rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10"
              >
                <div className="flex-1 min-w-[160px]">
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">English Name</label>
                  <input
                    required
                    value={newEn}
                    onChange={(e) => setNewEn(e.target.value)}
                    placeholder="e.g. White Pomfret"
                    className="w-full min-h-[42px] rounded-xl bg-[#061526] px-3 text-sm text-white ring-1 ring-white/15"
                  />
                </div>
                <div className="flex-1 min-w-[160px]">
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">தமிழ் பெயர்</label>
                  <input
                    required
                    value={newTa}
                    onChange={(e) => setNewTa(e.target.value)}
                    placeholder="வெள்ளை வாவல்"
                    className="w-full min-h-[42px] rounded-xl bg-[#061526] px-3 text-sm text-white ring-1 ring-white/15"
                  />
                </div>
                <select
                  aria-label="Category"
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value)}
                  className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15"
                >
                  <option value="Sea">Sea</option>
                  <option value="Dam">Dam</option>
                  <option value="Shellfish">Shellfish</option>
                  <option value="Marinated">Marinated</option>
                </select>
                <button
                  type="submit"
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-cyan-500 px-4 text-xs font-extrabold text-[#061526] cursor-pointer"
                >
                  <Plus className="h-4 w-4" /> Add Master Fish
                </button>
              </form>
            )}

            <AdminDataTable
              rows={items}
              loading={loading}
              onSearchChange={setSearch}
              searchPlaceholder="Search English or Tamil fish name..."
              filters={
                <select
                  aria-label="Filter approval status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15"
                >
                  <option value="all">All Items</option>
                  <option value="pending">Pending Approval Queue</option>
                  <option value="approved">Approved Library</option>
                  <option value="rejected">Rejected</option>
                </select>
              }
              columns={[
                {
                  key: "fish",
                  label: "Fish (EN / தமிழ்)",
                  render: (f) => (
                    <div className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={f.photo_url || "/images/sea-fish.webp"} alt={f.name_en} className="h-10 w-10 rounded-lg object-cover ring-1 ring-white/15" />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white">{f.name_en}</span>
                          <DemoTag isDemo={f.is_demo} />
                        </div>
                        <p className="text-xs text-cyan-300">{f.name_ta}</p>
                      </div>
                    </div>
                  ),
                },
                { key: "category", label: "Category", render: (f) => <span className="text-xs font-bold">{f.category}</span> },
                { key: "yield", label: "Net Yield", render: (f) => <span className="font-mono text-xs">{f.net_yield_pct}%</span> },
                {
                  key: "nutrition",
                  label: "Nutrition / 100g & Source",
                  render: (f) => (
                    <div className="text-[11px]">
                      <p className="text-slate-200">Protein {f.protein_g}g • {f.calories} kcal • Ω3 {f.omega3_g}g</p>
                      <p className="text-slate-400">{f.nutrition_source} ({f.nutrition_verified_date})</p>
                    </div>
                  ),
                },
                {
                  key: "approval_status",
                  label: "Status",
                  render: (f) => (
                    <div className="space-y-0.5">
                      <StatusPill status={f.approval_status} />
                      {f.submitted_by_shop_name && (
                        <p className="text-[10px] text-slate-400">By {f.submitted_by_shop_name}</p>
                      )}
                    </div>
                  ),
                },
                {
                  key: "actions",
                  label: "Review",
                  render: (f) =>
                    canWrite && f.approval_status === "pending" ? (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => act(f.id, "approve")}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-bold text-white cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => act(f.id, "reject")}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-rose-600 px-2.5 text-[11px] font-bold text-white cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500">—</span>
                    ),
                },
              ]}
            />
          </div>
        );
      }}
    </AdminShell>
  );
}
