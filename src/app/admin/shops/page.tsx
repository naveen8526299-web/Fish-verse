"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminDataTable } from "@/components/admin/AdminDataTable";
import { DemoTag, StatusPill } from "@/components/admin/AdminBadges";
import { AdminLeafletMap } from "@/components/admin/AdminLeafletMap";
import { ShopOpsDirectory } from "@/components/admin/ShopOpsDirectory";
import { downloadCsv, hasPerm } from "@/lib/admin-types";
import { hasValidCoords } from "@/lib/marketplace-types";
import { Map, Table2, Star, ExternalLink } from "lucide-react";

interface ShopRow {
  id: string;
  slug: string;
  name: string;
  owner_name: string;
  area: string;
  pincode: string;
  lat: number;
  lng: number;
  status: string;
  subscription_status: string;
  rating: number;
  total_orders: number;
  revenue_inr: number;
  is_demo: boolean;
}

export default function AdminShopsPage() {
  const [items, setItems] = useState<ShopRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [includeDemo, setIncludeDemo] = useState(false);
  const [sortBy, setSortBy] = useState("created_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [viewMode, setViewMode] = useState<"ops" | "table" | "map">("ops");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: "20",
        search,
        status,
        includeDemo: String(includeDemo),
        sortBy,
        sortDir,
      });
      const res = await fetch(`/api/admin/shops?${qs}`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setItems(d.items || []);
        setTotal(d.total || 0);
      }
    } finally {
      setLoading(false);
    }
  }, [page, search, status, includeDemo, sortBy, sortDir]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSort = (key: string) => {
    if (sortBy === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortBy(key);
      setSortDir("desc");
    }
  };

  return (
    <AdminShell
      resource="shops"
      title="Partner Shops"
      subtitle="Verify KYC documents, approve live stores, monitor ratings & Coimbatore coverage map"
    >
      {({ user }) => (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/admin/requests"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 text-xs font-extrabold text-[#061526] hover:bg-amber-400"
              >
                Registration Requests &amp; Passwords →
              </Link>
              <button
                type="button"
                onClick={() => setViewMode("ops")}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold cursor-pointer ${
                  viewMode === "ops" ? "bg-cyan-500 text-[#061526]" : "bg-white/5 text-slate-200"
                }`}
              >
                Live Ops &amp; Plans
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold cursor-pointer ${
                  viewMode === "table" ? "bg-cyan-500 text-[#061526]" : "bg-white/5 text-slate-200"
                }`}
              >
                <Table2 className="h-4 w-4" /> Table View
              </button>
              <button
                type="button"
                onClick={() => setViewMode("map")}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold cursor-pointer ${
                  viewMode === "map" ? "bg-cyan-500 text-[#061526]" : "bg-white/5 text-slate-200"
                }`}
              >
                <Map className="h-4 w-4" /> Coimbatore Map
              </button>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeDemo}
                onChange={(e) => setIncludeDemo(e.target.checked)}
                className="h-4 w-4 accent-violet-500"
              />
              Show DEMO rows
            </label>
          </div>

          {viewMode === "ops" ? (
            <ShopOpsDirectory />
          ) : viewMode === "map" ? (
            <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 space-y-2">
              <p className="text-xs text-slate-400">
                Viewport centered on Coimbatore • {items.filter((s) => hasValidCoords(s.lat, s.lng)).length} shops with verified pins
              </p>
              <AdminLeafletMap
                height={440}
                markers={items
                  .filter((s) => hasValidCoords(s.lat, s.lng))
                  .map((s) => ({
                    id: s.id,
                    lat: Number(s.lat),
                    lng: Number(s.lng),
                    label: s.name,
                    sublabel: `${s.area || "Location set"} • ${s.status.toUpperCase()}`,
                    color:
                      s.status === "active"
                        ? "emerald"
                        : s.status === "pending"
                        ? "amber"
                        : "rose",
                  }))}
              />
            </div>
          ) : (
            <AdminDataTable
              rows={items}
              total={total}
              page={page}
              limit={20}
              loading={loading}
              sortBy={sortBy}
              sortDir={sortDir}
              onSortChange={handleSort}
              onPageChange={setPage}
              onSearchChange={(q) => {
                setSearch(q);
                setPage(1);
              }}
              searchPlaceholder="Search shop, area, or pincode..."
              canExport={hasPerm(user.permissions, "shops", "export")}
              onExportCsv={() =>
                downloadCsv(
                  "fisso-shops.csv",
                  ["Name", "Owner", "Status", "Subscription", "Area", "Pincode", "Rating", "Orders", "Revenue INR", "Demo"],
                  items.map((s) => [
                    s.name,
                    s.owner_name,
                    s.status,
                    s.subscription_status,
                    s.area,
                    s.pincode,
                    s.rating,
                    s.total_orders,
                    s.revenue_inr,
                    s.is_demo ? "YES" : "NO",
                  ])
                )
              }
              filters={
                <select
                  aria-label="Filter by status"
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setPage(1);
                  }}
                  className="min-h-[42px] rounded-xl bg-[#061526] px-3 text-xs font-bold text-white ring-1 ring-white/15"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="active">Active</option>
                  <option value="info_requested">Info Requested</option>
                  <option value="suspended">Suspended</option>
                  <option value="rejected">Rejected</option>
                </select>
              }
              columns={[
                {
                  key: "name",
                  label: "Shop Name",
                  sortable: true,
                  render: (s) => (
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/admin/shops/${s.id}`}
                          className="font-bold text-cyan-200 hover:underline"
                        >
                          {s.name}
                        </Link>
                        <DemoTag isDemo={s.is_demo} />
                      </div>
                      <p className="text-xs text-slate-400">{s.owner_name}</p>
                    </div>
                  ),
                },
                { key: "status", label: "Status", render: (s) => <StatusPill status={s.status} /> },
                {
                  key: "subscription_status",
                  label: "Subscription",
                  render: (s) => <StatusPill status={s.subscription_status} />,
                },
                {
                  key: "area",
                  label: "Area / Pin",
                  render: (s) => (
                    <span className="text-xs text-slate-200">
                      {s.area} • <span className="font-mono text-slate-400">{s.pincode}</span>
                    </span>
                  ),
                },
                {
                  key: "rating",
                  label: "Rating",
                  sortable: true,
                  render: (s) => (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300">
                      <Star className="h-3.5 w-3.5 fill-amber-300" /> {Number(s.rating || 0).toFixed(1)}
                    </span>
                  ),
                },
                {
                  key: "total_orders",
                  label: "Orders",
                  render: (s) => <span className="font-mono text-xs">{s.total_orders}</span>,
                },
                {
                  key: "revenue_inr",
                  label: "Revenue",
                  sortable: true,
                  render: (s) => (
                    <span className="font-mono text-xs font-bold text-emerald-300">
                      ₹{Number(s.revenue_inr || 0).toLocaleString("en-IN")}
                    </span>
                  ),
                },
                {
                  key: "actions",
                  label: "Detail",
                  render: (s) => (
                    <Link
                      href={`/admin/shops/${s.id}`}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-white/10 px-2.5 text-xs font-bold text-white hover:bg-white/15"
                    >
                      Review <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  ),
                },
              ]}
            />
          )}
        </div>
      )}
    </AdminShell>
  );
}
