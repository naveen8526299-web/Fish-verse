"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Bot,
  Copy,
  Send,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type { MarketplaceProduct, MarketplaceShop } from "@/lib/marketplace-types";
import type {
  BilingualCopyDraft,
  BusinessAssistantResponse,
  DemandForecastResult,
  InventoryAlertsResult,
} from "@/lib/intelligence-engine";

const QUICK_QUESTIONS = [
  "Which products sold the most?",
  "Which products need restocking?",
  "How much did I sell this month?",
  "Which products are not selling?",
  "What is my busiest day?",
  "How many orders were cancelled?",
];

export function PartnerBusinessAssistant({
  shop,
  products,
}: {
  shop: MarketplaceShop;
  products: MarketplaceProduct[];
}) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<BusinessAssistantResponse | null>(null);
  const [alerts, setAlerts] = useState<InventoryAlertsResult | null>(null);
  const [forecast, setForecast] = useState<DemandForecastResult | null>(null);
  const [asking, setAsking] = useState(false);

  // Ad / Listing copy assistant state
  const [selectedProdId, setSelectedProdId] = useState("");
  const [occasion, setOccasion] = useState<"daily" | "weekend" | "family" | "festival">("weekend");
  const [copyDraft, setCopyDraft] = useState<BilingualCopyDraft | null>(null);
  const [generating, setGenerating] = useState(false);

  const ownProducts = products.filter((p) => p.shopId === shop.id);

  const loadInit = useCallback(async () => {
    try {
      const res = await fetch("/api/partner/assistant", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setAlerts(d.inventoryAlerts || null);
        setForecast(d.demandForecast || null);
        setAnswer(d.summaryAnswer || null);
      }
    } catch {
      // keep dashboard functional even if endpoint unavailable
    }
  }, []);

  useEffect(() => {
    void loadInit();
  }, [loadInit]);

  const ask = async (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    setAsking(true);
    setQuestion(clean);
    try {
      const res = await fetch("/api/partner/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ask", question: clean }),
      });
      const d = await res.json();
      if (res.ok && d.result) {
        setAnswer(d.result as BusinessAssistantResponse);
      }
    } finally {
      setAsking(false);
    }
  };

  const generateCopy = async () => {
    setGenerating(true);
    try {
      const res = await fetch("/api/partner/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate_copy",
          productId: selectedProdId || undefined,
          productName: !selectedProdId ? `${shop.name} Fresh Specials` : undefined,
          occasion,
        }),
      });
      const d = await res.json();
      if (res.ok && d.copy) {
        setCopyDraft(d.copy as BilingualCopyDraft);
        toast.success("Bilingual ad draft ready — review before publishing!");
      }
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Shop Business Assistant Q&A */}
      <section className="rounded-3xl bg-white p-4 sm:p-5 ring-1 ring-[#DCE3DD] space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base sm:text-lg font-extrabold text-[#102B2E] flex items-center gap-2">
              <Bot className="h-5 w-5 text-[#205651]" />
              FissoFish Business Assistant
            </h3>
            <p className="text-[11px] text-slate-600">
              Answers strictly from {shop.name}&apos;s real order &amp; stock records — never invents numbers.
            </p>
          </div>
          <span className="rounded-full bg-[#E7EFE9] px-2.5 py-1 text-[10px] font-extrabold text-[#205651] uppercase">
            Real Shop Data
          </span>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {QUICK_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => void ask(q)}
              className="shrink-0 rounded-full bg-[#F8F7F2] px-3 py-1.5 text-xs font-bold text-[#102B2E] ring-1 ring-[#DCE3DD] hover:ring-[#205651] cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void ask(question);
          }}
          className="flex gap-2"
        >
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about sales, stock, slow items, or busiest day..."
            className="flex-1 min-h-[46px] rounded-xl bg-slate-50 px-3.5 text-sm font-semibold text-[#102B2E] ring-1 ring-slate-300"
          />
          <button
            type="submit"
            disabled={asking}
            className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-[#205651] px-4 text-xs font-extrabold text-white cursor-pointer disabled:opacity-50"
          >
            <Send className="h-4 w-4" /> Ask
          </button>
        </form>

        {answer && (
          <div className="rounded-2xl bg-[#F8F7F2] p-4 ring-1 ring-[#DCE3DD] space-y-2 text-xs">
            <p className="text-[10px] font-bold uppercase text-slate-500">
              Measured • {answer.dataPeriod}
            </p>
            <p className="text-sm font-extrabold text-[#102B2E]">{answer.answer}</p>
            {answer.facts.length > 0 && (
              <ul className="list-disc list-inside space-y-0.5 text-slate-700">
                {answer.facts.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            )}
            {answer.recommendations.length > 0 && (
              <p className="pt-1 border-t border-slate-200 text-[#205651] font-semibold">
                Recommendation: {answer.recommendations.join(" ")}
              </p>
            )}
          </div>
        )}

        {/* Inventory Alerts + Honest Forecast */}
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-2xl bg-amber-50/70 p-3.5 ring-1 ring-amber-200 text-xs space-y-1">
            <p className="font-extrabold text-amber-950 flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-amber-700" /> Inventory Alerts
            </p>
            {alerts ? (
              <p className="text-amber-900">
                <strong>{alerts.outOfStock.length}</strong> sold out •{" "}
                <strong>{alerts.lowStock.length}</strong> low stock (≤ 2 kg) •{" "}
                <strong>{alerts.slowMovers.length}</strong> no-order items.
              </p>
            ) : (
              <p className="text-amber-900">Checking live stock...</p>
            )}
            <p className="text-[11px] text-amber-800">
              FissoFish never modifies stock or orders automatically.
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200 text-xs space-y-1">
            <p className="font-extrabold text-[#102B2E] flex items-center gap-1.5">
              <TrendingUp className="h-4 w-4 text-[#205651]" /> Demand Forecast (Estimate)
            </p>
            <p className="text-slate-700 leading-relaxed">
              {forecast?.message || "Checking sales history..."}
            </p>
          </div>
        </div>
      </section>

      {/* Bilingual Ad & Listing Copy Assistant */}
      <section className="rounded-3xl bg-white p-4 sm:p-5 ring-1 ring-[#DCE3DD] space-y-3">
        <div>
          <h4 className="font-display text-base font-extrabold text-[#102B2E] flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#205651]" />
            Bilingual Ad &amp; Listing Copy Helper (English + தமிழ்)
          </h4>
          <p className="text-[11px] text-slate-600">
            Creates truthful drafts from your actual items &amp; prices — review before publishing.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Choose product"
            value={selectedProdId}
            onChange={(e) => setSelectedProdId(e.target.value)}
            className="flex-1 min-w-[180px] min-h-[44px] rounded-xl bg-slate-50 px-3 text-xs font-bold text-[#102B2E] ring-1 ring-slate-300"
          >
            <option value="">General Shop Promotion</option>
            {ownProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (₹{p.pricePerKg}/kg)
              </option>
            ))}
          </select>
          <select
            aria-label="Campaign occasion"
            value={occasion}
            onChange={(e) =>
              setOccasion(e.target.value as "daily" | "weekend" | "family" | "festival")
            }
            className="min-h-[44px] rounded-xl bg-slate-50 px-3 text-xs font-bold text-[#102B2E] ring-1 ring-slate-300"
          >
            <option value="weekend">Weekend Special</option>
            <option value="daily">Daily Fresh</option>
            <option value="family">Family Pack</option>
            <option value="festival">Festive Selection</option>
          </select>
          <button
            type="button"
            disabled={generating}
            onClick={() => void generateCopy()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#102B2E] px-4 text-xs font-extrabold text-white cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" /> {generating ? "Drafting..." : "Draft Copy"}
          </button>
        </div>

        {copyDraft && (
          <div className="rounded-2xl bg-[#F8F7F2] p-4 ring-1 ring-[#DCE3DD] space-y-2 text-xs">
            <p className="text-[11px] font-bold text-amber-900 bg-amber-100/70 rounded-lg px-2.5 py-1">
              {copyDraft.requiresReviewNotice}
            </p>
            <p><strong>EN Headline:</strong> {copyDraft.headlineEn}</p>
            <p><strong>தமிழ்:</strong> {copyDraft.headlineTa}</p>
            <p><strong>EN Description:</strong> {copyDraft.descriptionEn}</p>
            <p><strong>தமிழ் விவரம்:</strong> {copyDraft.descriptionTa}</p>
            <p className="font-mono text-[11px] text-slate-600"><strong>SEO Title:</strong> {copyDraft.seoTitle}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(copyDraft.whatsappText);
                  toast.success("WhatsApp caption copied!");
                }}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#205651] px-3 font-bold text-white cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" /> Copy WhatsApp Caption
              </button>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(copyDraft.descriptionEn);
                  toast.success("English description copied!");
                }}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-white px-3 font-bold text-[#102B2E] ring-1 ring-slate-300 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" /> Copy Description
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
