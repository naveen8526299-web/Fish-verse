"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { hasPerm } from "@/lib/admin-types";
import { Lock, Plus } from "lucide-react";
import { toast } from "sonner";

interface EnquiryRow {
  id: string;
  enquiry_type: string;
  organisation: string;
  contact_name: string;
  email: string;
  phone: string;
  city: string;
  message: string;
  status: string;
  created_at: string;
}

interface AppRow {
  id: string;
  full_name: string;
  email: string;
  role_area: string;
  employment_type: string;
  location: string;
  portfolio_url: string;
  summary: string;
  status: string;
  created_at: string;
}

interface NewsRow {
  id: string;
  slug: string;
  title: string;
  summary: string;
  status: string;
  published_at: string | null;
}

export default function AdminCorporatePage() {
  const [enquiries, setEnquiries] = useState<EnquiryRow[]>([]);
  const [applications, setApplications] = useState<AppRow[]>([]);
  const [newsPosts, setNewsPosts] = useState<NewsRow[]>([]);
  const [tab, setTab] = useState<"enquiries" | "careers" | "news">("enquiries");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/corporate", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setEnquiries(d.enquiries || []);
      setApplications(d.applications || []);
      setNewsPosts(d.newsPosts || []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const updateEnquiry = async (id: string, status: string) => {
    const res = await fetch("/api/admin/corporate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_enquiry", id, status }),
    });
    if (res.ok) {
      toast.success("Enquiry status updated.");
      await load();
    }
  };

  const updateApp = async (id: string, status: string) => {
    const res = await fetch("/api/admin/corporate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_application", id, status }),
    });
    if (res.ok) {
      toast.success("Application status updated.");
      await load();
    }
  };

  const createNews = async (e: React.FormEvent, publishNow: boolean) => {
    e.preventDefault();
    const res = await fetch("/api/admin/corporate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_news",
        title,
        summary,
        content,
        status: publishNow ? "published" : "draft",
      }),
    });
    if (res.ok) {
      toast.success(publishNow ? "Announcement published!" : "Draft saved.");
      setTitle("");
      setSummary("");
      setContent("");
      await load();
    } else {
      const err = (await res.json()) as { error?: string };
      toast.error(err.error || "Could not save news post.");
    }
  };

  const toggleNews = async (id: string, nextStatus: "published" | "draft") => {
    const res = await fetch("/api/admin/corporate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_news", id, status: nextStatus }),
    });
    if (res.ok) {
      toast.success(`Post marked ${nextStatus}.`);
      await load();
    }
  };

  return (
    <AdminShell
      resource="content"
      title="Corporate, Careers & Press CMS"
      subtitle="Manage partnership enquiries, career EOIs, draft/published news & private investor metrics"
    >
      {({ user }) => {
        const canWrite = hasPerm(user.permissions, "content", "update") && !user.readOnlySupport;
        return (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2">
                {(["enquiries", "careers", "news"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={`min-h-[40px] rounded-xl px-4 text-xs font-extrabold capitalize cursor-pointer ${
                      tab === t ? "bg-cyan-500 text-[#061526]" : "bg-white/5 text-slate-300 ring-1 ring-white/10"
                    }`}
                  >
                    {t} ({t === "enquiries" ? enquiries.length : t === "careers" ? applications.length : newsPosts.length})
                  </button>
                ))}
              </div>
              <Link
                href="/business/investor-information"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-500/15 px-4 text-xs font-extrabold text-amber-200 ring-1 ring-amber-400/30"
              >
                <Lock className="h-3.5 w-3.5" /> Open Investor View
              </Link>
            </div>

            {tab === "enquiries" && (
              <div className="space-y-3">
                {enquiries.length === 0 ? (
                  <div className="rounded-2xl bg-[#0A1929] p-6 ring-1 ring-white/10 text-xs text-slate-400">
                    No partnership enquiries yet. Public form lives at <Link href="/business" className="underline text-cyan-300">/business</Link>.
                  </div>
                ) : (
                  enquiries.map((q) => (
                    <div key={q.id} className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-bold text-white">
                          {q.contact_name} {q.organisation ? `(${q.organisation})` : ""} — <span className="text-cyan-300">{q.enquiry_type}</span>
                        </p>
                        <select
                          disabled={!canWrite}
                          value={q.status}
                          onChange={(e) => void updateEnquiry(q.id, e.target.value)}
                          className="rounded-lg bg-[#061526] px-2.5 py-1 text-[11px] font-bold text-white ring-1 ring-white/15"
                        >
                          <option value="new">New</option>
                          <option value="reviewing">Reviewing</option>
                          <option value="replied">Replied</option>
                          <option value="closed">Closed</option>
                        </select>
                      </div>
                      <p className="text-slate-400">{q.email} {q.phone ? `• ${q.phone}` : ""} {q.city ? `• ${q.city}` : ""}</p>
                      <p className="text-slate-200 whitespace-pre-line">{q.message}</p>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "careers" && (
              <div className="space-y-3">
                {applications.length === 0 ? (
                  <div className="rounded-2xl bg-[#0A1929] p-6 ring-1 ring-white/10 text-xs text-slate-400">
                    No career applications yet. Public form lives at <Link href="/careers" className="underline text-cyan-300">/careers</Link>.
                  </div>
                ) : (
                  applications.map((a) => (
                    <div key={a.id} className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-bold text-white">
                          {a.full_name} — <span className="text-cyan-300">{a.role_area}</span> ({a.employment_type})
                        </p>
                        <select
                          disabled={!canWrite}
                          value={a.status}
                          onChange={(e) => void updateApp(a.id, e.target.value)}
                          className="rounded-lg bg-[#061526] px-2.5 py-1 text-[11px] font-bold text-white ring-1 ring-white/15"
                        >
                          <option value="received">Received</option>
                          <option value="shortlisted">Shortlisted</option>
                          <option value="interview">Interview</option>
                          <option value="closed">Closed</option>
                        </select>
                      </div>
                      <p className="text-slate-400">{a.email} • {a.location} {a.portfolio_url ? `• ${a.portfolio_url}` : ""}</p>
                      <p className="text-slate-200 whitespace-pre-line">{a.summary}</p>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "news" && (
              <div className="space-y-4">
                {canWrite && (
                  <form onSubmit={(e) => void createNews(e, false)} className="rounded-2xl bg-[#0A1929] p-5 ring-1 ring-white/10 space-y-3">
                    <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                      <Plus className="h-4 w-4 text-cyan-300" /> Draft Company Announcement
                    </h2>
                    <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Title *" className="w-full min-h-[42px] rounded-xl bg-[#061526] px-3 text-sm text-white ring-1 ring-white/15" />
                    <input value={summary} onChange={(e) => setSummary(e.target.value)} required placeholder="Short summary *" className="w-full min-h-[42px] rounded-xl bg-[#061526] px-3 text-sm text-white ring-1 ring-white/15" />
                    <textarea value={content} onChange={(e) => setContent(e.target.value)} required rows={4} placeholder="Full factual announcement text *" className="w-full rounded-xl bg-[#061526] p-3 text-sm text-white ring-1 ring-white/15" />
                    <div className="flex flex-wrap gap-2">
                      <button type="submit" className="min-h-[40px] rounded-xl bg-white/10 px-4 text-xs font-extrabold text-white cursor-pointer">
                        Save as Draft
                      </button>
                      <button type="button" onClick={(e) => void createNews(e, true)} className="min-h-[40px] rounded-xl bg-cyan-500 px-4 text-xs font-extrabold text-[#061526] cursor-pointer">
                        Publish Now
                      </button>
                    </div>
                  </form>
                )}
                {newsPosts.map((n) => (
                  <div key={n.id} className="rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-white">{n.title} <span className={`ml-2 rounded-full px-2 py-0.5 text-[10px] uppercase ${n.status === "published" ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"}`}>{n.status}</span></p>
                      <p className="text-slate-400 mt-0.5">{n.summary}</p>
                    </div>
                    {canWrite && (
                      <button
                        type="button"
                        onClick={() => void toggleNews(n.id, n.status === "published" ? "draft" : "published")}
                        className="rounded-lg bg-white/10 px-3 py-1.5 font-bold text-white cursor-pointer"
                      >
                        {n.status === "published" ? "Unpublish" : "Publish"}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }}
    </AdminShell>
  );
}
