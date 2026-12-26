"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  RefreshCw,
  Search,
  AlertTriangle,
} from "lucide-react";

interface SeoAuditRow {
  shopId: string;
  shopName: string;
  slug: string;
  canonicalUrl: string;
  status: string;
  isIndexable: boolean;
  scorePct: number;
  productCount: number;
  missingFields: string[];
}

interface SeoDashboardResp {
  summary: {
    totalRealShops: number;
    publishedShopPages: number;
    hiddenOrPendingShops: number;
    publishedProducts: number;
    categoryPages: number;
    localityPages: number;
    totalSitemapUrls: number;
    avgScorePct: number;
    shopsMissingMeta: number;
    shopsMissingImages: number;
    shopsMissingDescriptions: number;
  };
  integrations: {
    sitemapUrl: string;
    robotsUrl: string;
    merchantFeedUrl?: string;
    searchConsoleConfigured: boolean;
    ga4Configured: boolean;
  };
  merchantFeed?: {
    feedUrl: string;
    jsonCheckUrl: string;
    eligibleCount: number;
    excludedCount: number;
    exclusionReasons: Record<string, number>;
  };
  funnel?: {
    counts: Record<string, number>;
    topSearches: Array<{ term: string; count: number }>;
  };
  audits: SeoAuditRow[];
}

export default function AdminSeoPage() {
  const [data, setData] = useState<SeoDashboardResp | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/seo", { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const s = data?.summary;

  return (
    <AdminShell
      resource="settings"
      title="Dual SEO Command Center"
      subtitle="Channel A (FissoFish Marketplace categories & Coimbatore localities) + Channel B (Individual shop SEO pages)"
    >
      {() => (
        <div className="space-y-6">
          {/* Quick Actions & Integrations */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10">
            <div className="flex flex-wrap gap-2">
              <a
                href={data?.integrations.sitemapUrl || "https://fissofish.in/sitemap.xml"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 text-xs font-extrabold text-[#061526]"
              >
                <Globe className="h-4 w-4" /> Open Sitemap XML <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href={data?.integrations.robotsUrl || "https://fissofish.in/robots.txt"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/10 px-3.5 text-xs font-bold text-white"
              >
                robots.txt <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href={data?.merchantFeed?.feedUrl || "https://fissofish.in/merchant-feed.xml"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-500/20 px-3.5 text-xs font-bold text-amber-200 ring-1 ring-amber-400/35"
              >
                Merchant Feed XML <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href="https://search.google.com/search-console"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-500/20 px-3.5 text-xs font-bold text-emerald-200 ring-1 ring-emerald-400/35"
              >
                <Search className="h-4 w-4" /> Google Search Console <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-bold text-slate-200 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh Audit
            </button>
          </div>

          {/* KPI Strip */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Published Shop Pages", value: s ? `${s.publishedShopPages}/${s.totalRealShops}` : "—", accent: "text-emerald-300" },
              { label: "Total Sitemap URLs", value: s ? String(s.totalSitemapUrls) : "—", accent: "text-cyan-300" },
              { label: "Avg Shop SEO Score", value: s ? `${s.avgScorePct}%` : "—", accent: "text-white" },
              { label: "Missing Descriptions / Images", value: s ? `${s.shopsMissingDescriptions} / ${s.shopsMissingImages}` : "—", accent: "text-amber-300" },
            ].map((k) => (
              <div key={k.label} className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10">
                <p className="text-xs font-semibold text-slate-400">{k.label}</p>
                <p className={`mt-1 font-mono text-2xl font-extrabold ${k.accent}`}>
                  {loading ? "…" : k.value}
                </p>
              </div>
            ))}
          </div>

          {/* Google Integration Status */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 flex items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-extrabold text-white">Google Search Console Verification</p>
                <p className="text-slate-400">Meta verification tokens active in layout.tsx</p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 font-bold text-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5" /> Active
              </span>
            </div>
            <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 flex items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-extrabold text-white">Google Analytics 4 (GA4)</p>
                <p className="text-slate-400">
                  {data?.integrations.ga4Configured
                    ? "Live via NEXT_PUBLIC_GA_MEASUREMENT_ID"
                    : "Optional: set NEXT_PUBLIC_GA_MEASUREMENT_ID in Vercel"}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-bold ${
                  data?.integrations.ga4Configured
                    ? "bg-emerald-500/20 text-emerald-200"
                    : "bg-amber-500/20 text-amber-200"
                }`}
              >
                {data?.integrations.ga4Configured ? "Connected" : "Optional"}
              </span>
            </div>
          </div>

          {/* Google Merchant Center Feed Card */}
          {data?.merchantFeed && (
            <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold text-white">
                    Google Merchant Center &amp; Shopping Feed
                  </h2>
                  <p className="text-slate-400">
                    Live RSS 2.0 XML feed synced with active non-demo shops (excludes out-of-stock &amp; paused items).
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={data.merchantFeed.feedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl bg-amber-500/20 px-3 py-1.5 font-bold text-amber-200 ring-1 ring-amber-400/35"
                  >
                    Open XML Feed
                  </a>
                  <a
                    href={data.merchantFeed.jsonCheckUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl bg-white/10 px-3 py-1.5 font-bold text-white"
                  >
                    JSON Validator
                  </a>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div className="rounded-xl bg-[#061526] p-2.5 ring-1 ring-white/10">
                  <p className="font-mono text-lg font-extrabold text-emerald-300">
                    {data.merchantFeed.eligibleCount}
                  </p>
                  <p className="text-[10px] font-bold text-slate-400">Eligible Products</p>
                </div>
                <div className="rounded-xl bg-[#061526] p-2.5 ring-1 ring-white/10">
                  <p className="font-mono text-lg font-extrabold text-amber-300">
                    {data.merchantFeed.excludedCount}
                  </p>
                  <p className="text-[10px] font-bold text-slate-400">Excluded</p>
                </div>
                <div className="rounded-xl bg-[#061526] p-2.5 ring-1 ring-white/10 sm:col-span-2 text-left flex flex-col justify-center">
                  <p className="font-mono text-[11px] text-cyan-200 break-all">
                    {data.merchantFeed.feedUrl}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Paste into Merchant Center → Products → Feeds → Scheduled Fetch.
                  </p>
                </div>
              </div>
              {Object.keys(data.merchantFeed.exclusionReasons).length > 0 && (
                <p className="text-[11px] text-amber-200">
                  Exclusions:{" "}
                  {Object.entries(data.merchantFeed.exclusionReasons)
                    .map(([reason, cnt]) => `${reason} (${cnt})`)
                    .join(" • ")}
                </p>
              )}
              <p className="text-[11px] text-slate-400">
                Policy note: Perishable fresh fish/meat items use <code>identifier_exists=no</code> and link to <code>/refund-policy</code>. Google may require Local Inventory / perishable food verification before free listings or ads activate.
              </p>
            </div>
          )}

          {/* Individual Shop SEO Audit Table */}
          {data?.funnel && (
            <div className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 space-y-3">
              <h2 className="text-sm font-extrabold text-white">
                Marketplace Conversion Funnel (Last 30 Days)
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-center text-xs">
                {[
                  ["Store Visits", data.funnel.counts.storefront_visit || 0],
                  ["Item Clicks", data.funnel.counts.product_click || 0],
                  ["WhatsApp", data.funnel.counts.whatsapp_click || 0],
                  ["Calls", data.funnel.counts.phone_click || 0],
                  ["Maps", data.funnel.counts.maps_click || 0],
                  ["Add Cart", data.funnel.counts.add_to_cart || 0],
                  ["Checkouts", data.funnel.counts.checkout_start || 0],
                  ["Orders", data.funnel.counts.order_complete || 0],
                ].map(([label, val]) => (
                  <div key={String(label)} className="rounded-xl bg-[#061526] p-2.5 ring-1 ring-white/10">
                    <p className="font-mono text-lg font-extrabold text-cyan-300">{String(val)}</p>
                    <p className="text-[10px] font-bold text-slate-400">{String(label)}</p>
                  </div>
                ))}
              </div>
              {data.funnel.topSearches.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-300">
                  <span className="font-bold text-slate-400">Top Searches:</span>
                  {data.funnel.topSearches.map((t) => (
                    <span key={t.term} className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono">
                      {t.term} ({t.count})
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="rounded-2xl bg-[#0A1929] ring-1 ring-white/10 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-[10px] uppercase text-slate-400">
                <tr>
                  <th className="p-3.5">Shop &amp; Canonical URL</th>
                  <th className="p-3.5">Indexable</th>
                  <th className="p-3.5">SEO Score</th>
                  <th className="p-3.5">Products</th>
                  <th className="p-3.5">Missing Items</th>
                  <th className="p-3.5">Tools</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-200">
                {(data?.audits || []).map((a) => (
                  <tr key={a.shopId}>
                    <td className="p-3.5">
                      <Link href={`/admin/shops/${a.shopId}`} className="font-bold text-cyan-200 hover:underline">
                        {a.shopName}
                      </Link>
                      <p className="font-mono text-[10px] text-slate-400">/shop/{a.slug}</p>
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          a.isIndexable
                            ? "bg-emerald-500/20 text-emerald-200"
                            : "bg-slate-700 text-slate-300"
                        }`}
                      >
                        {a.isIndexable ? "LIVE" : a.status}
                      </span>
                    </td>
                    <td className="p-3.5 font-mono font-extrabold">
                      <span className={a.scorePct >= 80 ? "text-emerald-300" : "text-amber-300"}>
                        {a.scorePct}%
                      </span>
                    </td>
                    <td className="p-3.5 font-mono">{a.productCount}</td>
                    <td className="p-3.5">
                      {a.missingFields.length === 0 ? (
                        <span className="text-emerald-300 font-semibold">Complete ✓</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-200">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          {a.missingFields.join(", ")}
                        </span>
                      )}
                    </td>
                    <td className="p-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        {a.isIndexable && (
                          <a
                            href={`https://search.google.com/test/rich-results?url=${encodeURIComponent(a.canonicalUrl)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-lg bg-white/10 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-white/20"
                          >
                            Rich Results Test
                          </a>
                        )}
                        <Link
                          href={`/shop/${encodeURIComponent(a.slug)}`}
                          className="rounded-lg bg-cyan-500/20 px-2.5 py-1 text-[10px] font-bold text-cyan-200"
                        >
                          View Page
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
