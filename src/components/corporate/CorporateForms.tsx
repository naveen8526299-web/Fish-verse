"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

export function CorporateEnquiryForm() {
  const [enquiryType, setEnquiryType] = useState("retail_partnership");
  const [organisation, setOrganisation] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [refId, setRefId] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/corporate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "enquiry",
          enquiryType,
          organisation,
          contactName,
          email,
          phone,
          city,
          message,
        }),
      });
      const d = (await res.json()) as { error?: string; referenceId?: string };
      if (!res.ok) {
        toast.error(d.error || "Could not submit enquiry.");
        return;
      }
      setRefId(d.referenceId || "submitted");
      toast.success("Business enquiry recorded.");
    } finally {
      setSubmitting(false);
    }
  };

  if (refId) {
    return (
      <div className="rounded-3xl bg-[#E7EFE9] p-6 ring-1 ring-[#DCE3DD] space-y-2">
        <p className="inline-flex items-center gap-2 font-extrabold text-[#102B2E]">
          <CheckCircle2 className="h-5 w-5 text-[#205651]" /> Enquiry Received
        </p>
        <p className="text-xs text-[#2E4649]">
          Reference ID: <span className="font-mono font-bold text-[#102B2E]">{refId}</span>. Our team reviews partnership enquiries directly inside Fisso Ops.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="rounded-3xl bg-white p-6 sm:p-8 ring-1 ring-[#DCE3DD] space-y-4">
      <h2 className="font-display text-xl font-extrabold text-[#102B2E]">Submit a Partnership Enquiry</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-bold text-[#2E4649] space-y-1">
          <span>Enquiry Type *</span>
          <select
            value={enquiryType}
            onChange={(e) => setEnquiryType(e.target.value)}
            className="w-full min-h-[44px] rounded-xl bg-[#F8F7F2] px-3 text-sm font-semibold text-[#102B2E] ring-1 ring-[#DCE3DD]"
          >
            <option value="retail_partnership">Retail Partnership</option>
            <option value="food_distribution">Food Distribution</option>
            <option value="technology_partnership">Technology Partnership</option>
            <option value="regional_expansion">Regional Expansion</option>
            <option value="logistics_partnership">Logistics Partnership</option>
            <option value="enterprise_integration">Enterprise Integration</option>
            <option value="press_media">Press / Media</option>
            <option value="general_corporate">General Corporate</option>
          </select>
        </label>
        <label className="text-xs font-bold text-[#2E4649] space-y-1">
          <span>Organisation / Brand</span>
          <input value={organisation} onChange={(e) => setOrganisation(e.target.value)} placeholder="Company or shop group" className="w-full min-h-[44px] rounded-xl bg-[#F8F7F2] px-3 text-sm text-[#102B2E] ring-1 ring-[#DCE3DD]" />
        </label>
        <label className="text-xs font-bold text-[#2E4649] space-y-1">
          <span>Contact Name *</span>
          <input required value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder="Full name" className="w-full min-h-[44px] rounded-xl bg-[#F8F7F2] px-3 text-sm text-[#102B2E] ring-1 ring-[#DCE3DD]" />
        </label>
        <label className="text-xs font-bold text-[#2E4649] space-y-1">
          <span>Business Email *</span>
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" className="w-full min-h-[44px] rounded-xl bg-[#F8F7F2] px-3 text-sm text-[#102B2E] ring-1 ring-[#DCE3DD]" />
        </label>
        <label className="text-xs font-bold text-[#2E4649] space-y-1">
          <span>Phone (Optional)</span>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98..." className="w-full min-h-[44px] rounded-xl bg-[#F8F7F2] px-3 text-sm text-[#102B2E] ring-1 ring-[#DCE3DD]" />
        </label>
        <label className="text-xs font-bold text-[#2E4649] space-y-1">
          <span>City / Region</span>
          <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Coimbatore, Tamil Nadu" className="w-full min-h-[44px] rounded-xl bg-[#F8F7F2] px-3 text-sm text-[#102B2E] ring-1 ring-[#DCE3DD]" />
        </label>
      </div>
      <label className="block text-xs font-bold text-[#2E4649] space-y-1">
        <span>Message *</span>
        <textarea required rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Share how you would like to collaborate with FissoFish." className="w-full rounded-xl bg-[#F8F7F2] p-3 text-sm text-[#102B2E] ring-1 ring-[#DCE3DD]" />
      </label>
      <button type="submit" disabled={submitting} className="inline-flex min-h-[46px] items-center rounded-2xl bg-[#205651] px-6 text-sm font-extrabold text-white hover:bg-[#102B2E] cursor-pointer disabled:opacity-60">
        {submitting ? "Submitting…" : "Submit Enquiry"}
      </button>
    </form>
  );
}

export function CareerInterestForm() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [roleArea, setRoleArea] = useState("Business Development / Shop Acquisition");
  const [employmentType, setEmploymentType] = useState("full_time");
  const [location, setLocation] = useState("Coimbatore");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [summary, setSummary] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [refId, setRefId] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/corporate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "career_apply",
          fullName,
          email,
          phone,
          roleArea,
          employmentType,
          location,
          portfolioUrl,
          summary,
        }),
      });
      const d = (await res.json()) as { error?: string; referenceId?: string };
      if (!res.ok) {
        toast.error(d.error || "Could not submit application.");
        return;
      }
      setRefId(d.referenceId || "received");
      toast.success("Interest received!");
    } finally {
      setSubmitting(false);
    }
  };

  if (refId) {
    return (
      <div className="rounded-3xl bg-[#E7EFE9] p-6 ring-1 ring-[#DCE3DD] space-y-2">
        <p className="inline-flex items-center gap-2 font-extrabold text-[#102B2E]">
          <CheckCircle2 className="h-5 w-5 text-[#205651]" /> Application Recorded
        </p>
        <p className="text-xs text-[#2E4649]">
          Reference ID: <span className="font-mono font-bold">{refId}</span>. Your details are stored privately for administrator review only.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="rounded-3xl bg-white p-6 sm:p-8 ring-1 ring-[#DCE3DD] space-y-4">
      <h2 className="font-display text-xl font-extrabold text-[#102B2E]">Expression of Interest Form</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-bold text-[#2E4649] space-y-1">
          <span>Full Name *</span>
          <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full min-h-[44px] rounded-xl bg-[#F8F7F2] px-3 text-sm text-[#102B2E] ring-1 ring-[#DCE3DD]" />
        </label>
        <label className="text-xs font-bold text-[#2E4649] space-y-1">
          <span>Email *</span>
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full min-h-[44px] rounded-xl bg-[#F8F7F2] px-3 text-sm text-[#102B2E] ring-1 ring-[#DCE3DD]" />
        </label>
        <label className="text-xs font-bold text-[#2E4649] space-y-1">
          <span>Phone (Optional)</span>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full min-h-[44px] rounded-xl bg-[#F8F7F2] px-3 text-sm text-[#102B2E] ring-1 ring-[#DCE3DD]" />
        </label>
        <label className="text-xs font-bold text-[#2E4649] space-y-1">
          <span>Role Area *</span>
          <select value={roleArea} onChange={(e) => setRoleArea(e.target.value)} className="w-full min-h-[44px] rounded-xl bg-[#F8F7F2] px-3 text-sm font-semibold text-[#102B2E] ring-1 ring-[#DCE3DD]">
            <option>Business Development / Shop Acquisition</option>
            <option>Software Engineering</option>
            <option>AI / Data Engineering</option>
            <option>UI/UX Design</option>
            <option>Marketing &amp; Content</option>
            <option>Customer Support &amp; Operations</option>
          </select>
        </label>
        <label className="text-xs font-bold text-[#2E4649] space-y-1">
          <span>Preferred Engagement</span>
          <select value={employmentType} onChange={(e) => setEmploymentType(e.target.value)} className="w-full min-h-[44px] rounded-xl bg-[#F8F7F2] px-3 text-sm font-semibold text-[#102B2E] ring-1 ring-[#DCE3DD]">
            <option value="full_time">Full-time</option>
            <option value="part_time">Part-time</option>
            <option value="internship">Internship</option>
            <option value="contract">Contract</option>
            <option value="target_based_bd">Target-based Business Development</option>
          </select>
        </label>
        <label className="text-xs font-bold text-[#2E4649] space-y-1">
          <span>Location</span>
          <input value={location} onChange={(e) => setLocation(e.target.value)} className="w-full min-h-[44px] rounded-xl bg-[#F8F7F2] px-3 text-sm text-[#102B2E] ring-1 ring-[#DCE3DD]" />
        </label>
      </div>
      <label className="block text-xs font-bold text-[#2E4649] space-y-1">
        <span>Portfolio / LinkedIn / GitHub URL (HTTPS only, optional)</span>
        <input type="url" value={portfolioUrl} onChange={(e) => setPortfolioUrl(e.target.value)} placeholder="https://..." className="w-full min-h-[44px] rounded-xl bg-[#F8F7F2] px-3 text-sm text-[#102B2E] ring-1 ring-[#DCE3DD]" />
      </label>
      <label className="block text-xs font-bold text-[#2E4649] space-y-1">
        <span>Brief Background &amp; Experience *</span>
        <textarea required rows={4} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Share relevant experience and how you can help FissoFish grow." className="w-full rounded-xl bg-[#F8F7F2] p-3 text-sm text-[#102B2E] ring-1 ring-[#DCE3DD]" />
      </label>
      <button type="submit" disabled={submitting} className="inline-flex min-h-[46px] items-center rounded-2xl bg-[#205651] px-6 text-sm font-extrabold text-white hover:bg-[#102B2E] cursor-pointer disabled:opacity-60">
        {submitting ? "Submitting…" : "Send Expression of Interest"}
      </button>
    </form>
  );
}
