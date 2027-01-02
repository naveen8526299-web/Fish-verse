"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Mic,
  MicOff,
  Send,
  ShoppingBag,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { appendPersistedCartItem } from "@/lib/cart-storage";
import { computePackLineTotal } from "@/lib/cart-utils";
import type {
  AssistantLang,
  AssistantProductCard,
  AssistantReplyPayload,
} from "@/lib/shopping-assistant";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  payload?: AssistantReplyPayload;
}

const STARTER_CHIPS: Record<AssistantLang, string[]> = {
  en: [
    "500g Vanjaram curry cut",
    "Vanjaram benefits",
    "Low bone fish",
    "File a complaint",
    "Track my order",
    "Today's offers",
  ],
  ta: [
    "500 கிராம் வஞ்சரம்",
    "வஞ்சரம் சத்துக்கள்",
    "குறைந்த முள் மீன்",
    "புகார் பதிவு செய்ய வேண்டும்",
    "என் ஆர்டர் எங்கே",
    "இன்றைய சலுகைகள்",
  ],
};

type BrowserSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

export function VoiceShoppingAssistant() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<AssistantLang>("en");
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [input, setInput] = useState("");
  const [weightOverrides, setWeightOverrides] = useState<Record<string, number>>({});
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const hidden =
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/partner") ||
    pathname?.startsWith("/dashboard") ||
    pathname?.startsWith("/owner");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (hidden) return null;

  const speakText = (text: string, speakLang: AssistantLang) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      toast.info("Voice playback is not supported in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = speakLang === "ta" ? "ta-IN" : "en-IN";
    u.rate = 0.96;
    window.speechSynthesis.speak(u);
  };

  const stopSpeaking = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };

  const sendMessage = async (rawText: string) => {
    const query = rawText.trim();
    if (!query || loading) return;
    setInput("");
    setMessages((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, role: "user", text: query },
    ]);
    setLoading(true);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, lang }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(err.error || "Assistant is busy. Try again.");
        return;
      }
      const data = (await res.json()) as AssistantReplyPayload;
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: "assistant",
          text: data.replyText,
          payload: data,
        },
      ]);
      if (autoSpeak) speakText(data.spokenText, data.lang);
    } catch {
      toast.error("Network error reaching assistant.");
    } finally {
      setLoading(false);
    }
  };

  const toggleMic = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    if (typeof window === "undefined") return;
    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      toast.info(
        lang === "ta"
          ? "இந்த உலாவியில் குரல் பதிவு இல்லை. தயவுசெய்து தட்டச்சு செய்யவும்."
          : "Voice input is not supported in this browser. Please type your request."
      );
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = lang === "ta" ? "ta-IN" : "en-IN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript || "";
        if (transcript.trim()) {
          void sendMessage(transcript);
        }
      };
      rec.onerror = () => {
        setListening(false);
        toast.error(
          lang === "ta"
            ? "மைக்ரோஃபோன் அனுமதி கிடைக்கவில்லை."
            : "Could not access microphone. You can type below."
        );
      };
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      toast.error("Could not start voice input.");
    }
  };

  const handleAddToCart = (card: AssistantProductCard) => {
    const key = card.product.id;
    const w = weightOverrides[key] ?? card.suggestedWeightGrams;
    appendPersistedCartItem(
      {
        product: card.product,
        weightGrams: w,
        cutStyle: card.suggestedCut,
      },
      { shopSlug: card.shopSlug, shopName: card.shopName }
    );
    toast.success(
      lang === "ta"
        ? `${card.product.tamilName || card.product.name} (${w}g) கார்ட்டில் சேர்க்கப்பட்டது!`
        : `Added ${w}g ${card.product.name} from ${card.shopName} to cart!`
    );
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open FissoFish Voice and Text AI Assistant"
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-5 right-4 z-40 inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#102B2E] px-4 text-xs font-extrabold text-[#F8F7F2] shadow-xl ring-2 ring-[#E7EFE9]/40 hover:bg-[#205651] transition cursor-pointer"
        >
          <Sparkles className="h-4 w-4 text-[#F2EAE0]" />
          <span>{lang === "ta" ? "AI உதவியாளர்" : "Ask AI • தமிழ்"}</span>
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="FissoFish Bilingual Voice & Text Assistant"
          className="fixed inset-x-3 bottom-3 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[400px] max-h-[82vh] z-50 flex flex-col overflow-hidden rounded-3xl bg-[#F8F7F2] text-[#102B2E] shadow-2xl ring-1 ring-[#102B2E]/20"
        >
          {/* Header */}
          <div className="bg-[#102B2E] px-4 py-3 text-[#F8F7F2] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="h-4 w-4 text-[#F2EAE0] shrink-0" />
              <div className="leading-tight min-w-0">
                <p className="font-display text-sm font-extrabold truncate">
                  {lang === "ta" ? "FissoFish உதவியாளர்" : "FissoFish Voice Assistant"}
                </p>
                <p className="text-[10px] text-[#E7EFE9]/80 truncate">
                  {lang === "ta" ? "தமிழ் • English • பேசி ஆர்டர் செய்யுங்கள்" : "Order by voice, fish benefits & help"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setLang((l) => (l === "en" ? "ta" : "en"))}
                className="min-h-[34px] rounded-full bg-white/15 px-2.5 text-[11px] font-extrabold text-white cursor-pointer"
              >
                {lang === "en" ? "தமிழ்" : "EN"}
              </button>
              <button
                type="button"
                aria-label={autoSpeak ? "Mute auto-speak" : "Enable auto-speak"}
                onClick={() => {
                  if (autoSpeak) stopSpeaking();
                  setAutoSpeak((v) => !v);
                }}
                className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-full cursor-pointer ${
                  autoSpeak ? "bg-[#205651] text-white" : "bg-white/10 text-white/80"
                }`}
              >
                {autoSpeak ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
              <button
                type="button"
                aria-label="Close assistant"
                onClick={() => {
                  stopSpeaking();
                  setOpen(false);
                }}
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-full bg-white/10 text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
            <div className="rounded-2xl bg-white p-3 ring-1 ring-[#DCE3DD] space-y-2">
              <p className="font-semibold text-[#102B2E] leading-relaxed">
                {lang === "ta"
                  ? "வணக்கம்! மைக்கை அழுத்தி பேசுங்கள் அல்லது தட்டச்சு செய்யுங்கள் — மீன் ஆர்டர், மீன் சத்துக்கள், ஆர்டர் டிராக், புகார் அனைத்திற்கும் உதவுவேன்."
                  : "Hi! Tap the mic to speak or type below — I can find live products to add to cart, share fish nutrition & benefits, track orders, or guide you to file a complaint."}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {STARTER_CHIPS[lang].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => void sendMessage(chip)}
                    className="rounded-full bg-[#E7EFE9] px-2.5 py-1.5 text-[11px] font-bold text-[#102B2E] hover:bg-[#d7e5dc] cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
                <Link
                  href="/fish-guide"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#F2EAE0] px-2.5 py-1.5 text-[11px] font-bold text-[#4E3D28]"
                >
                  <BookOpen className="h-3 w-3" /> {lang === "ta" ? "மீன் வழிகாட்டி" : "Fish Guide"}
                </Link>
              </div>
            </div>

            {messages.map((m) => (
              <div
                key={m.id}
                className={`space-y-2 ${m.role === "user" ? "flex flex-col items-end" : ""}`}
              >
                <div
                  className={`rounded-2xl px-3.5 py-2.5 max-w-[92%] leading-relaxed ${
                    m.role === "user"
                      ? "bg-[#205651] text-white font-semibold"
                      : "bg-white text-[#102B2E] ring-1 ring-[#DCE3DD]"
                  }`}
                >
                  <p>{m.text}</p>
                  {m.role === "assistant" && (
                    <button
                      type="button"
                      onClick={() => speakText(m.payload?.spokenText || m.text, m.payload?.lang || lang)}
                      className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-extrabold text-[#205651] hover:underline cursor-pointer"
                    >
                      <Volume2 className="h-3 w-3" /> {lang === "ta" ? "கேட்கவும்" : "Listen"}
                    </button>
                  )}
                </div>

                {/* Live Orderable Product Cards */}
                {m.payload?.products && m.payload.products.length > 0 && (
                  <div className="space-y-2 w-full">
                    {m.payload.products.map((card) => {
                      const activeW = weightOverrides[card.product.id] ?? card.suggestedWeightGrams;
                      const est = computePackLineTotal(card.product, activeW, card.product.pricePerKg);
                      return (
                        <div
                          key={`${m.id}-${card.product.id}`}
                          className="rounded-2xl bg-white p-3 ring-1 ring-[#DCE3DD] space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-display font-extrabold text-sm truncate">{card.product.name}</p>
                              <p className="text-[11px] font-semibold text-[#205651] truncate">
                                {card.product.tamilName} • {card.shopName}
                              </p>
                            </div>
                            <span className="font-mono text-xs font-extrabold shrink-0">
                              ₹{card.displayPrice}/{card.displayUnit}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {[250, 500, 1000].map((w) => (
                              <button
                                key={w}
                                type="button"
                                onClick={() => setWeightOverrides((prev) => ({ ...prev, [card.product.id]: w }))}
                                className={`min-h-[30px] rounded-full px-2.5 text-[11px] font-bold cursor-pointer ${
                                  activeW === w
                                    ? "bg-[#102B2E] text-white"
                                    : "bg-[#F8F7F2] text-[#102B2E] ring-1 ring-[#DCE3DD]"
                                }`}
                              >
                                {w === 1000 ? "1kg" : `${w}g`}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => handleAddToCart(card)}
                              className="ml-auto inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[#205651] px-3 text-[11px] font-extrabold text-white cursor-pointer"
                            >
                              <ShoppingBag className="h-3.5 w-3.5" /> Add ₹{est}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Fish Details & Benefits Cards */}
                {m.payload?.fishDetails && m.payload.fishDetails.length > 0 && (
                  <div className="space-y-2 w-full">
                    {m.payload.fishDetails.map((f) => (
                      <div
                        key={`${m.id}-${f.id}`}
                        className="rounded-2xl bg-[#E7EFE9]/60 p-3 ring-1 ring-[#DCE3DD] space-y-1 text-[11px]"
                      >
                        <p className="font-display text-sm font-extrabold text-[#102B2E]">
                          {f.name_en} • {f.name_ta}
                        </p>
                        <p className="text-[#2E4649]">
                          {m.payload?.lang === "ta" ? f.nutrition_summary_ta : f.nutrition_summary_en}
                        </p>
                        <p className="font-bold text-[#102B2E]">
                          Bone: {f.bone_level} • Yield: ~{f.typical_cleaned_yield_pct}% • Dishes: {f.best_for_dishes.join(", ")}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Action Buttons */}
                {m.payload?.actions && m.payload.actions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {m.payload.actions.map((a) => (
                      <Link
                        key={`${m.id}-${a.href}-${a.labelEn}`}
                        href={a.href}
                        onClick={() => setOpen(false)}
                        className={`inline-flex min-h-[34px] items-center rounded-xl px-3 text-[11px] font-extrabold ${
                          a.variant === "primary"
                            ? "bg-[#102B2E] text-white"
                            : "bg-white text-[#102B2E] ring-1 ring-[#DCE3DD]"
                        }`}
                      >
                        {lang === "ta" ? a.labelTa : a.labelEn}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="rounded-2xl bg-white px-3.5 py-2.5 ring-1 ring-[#DCE3DD] text-[#205651] font-bold w-fit">
                {lang === "ta" ? "தேடுகிறேன்…" : "Checking live shops…"}
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Voice + Text Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="border-t border-[#DCE3DD] bg-white p-2.5 flex items-center gap-2"
          >
            <button
              type="button"
              onClick={toggleMic}
              aria-label={listening ? "Stop voice input" : "Speak in Tamil or English"}
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full cursor-pointer shrink-0 ${
                listening
                  ? "bg-rose-600 text-white animate-pulse"
                  : "bg-[#E7EFE9] text-[#205651] hover:bg-[#d7e5dc]"
              }`}
            >
              {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                listening
                  ? lang === "ta" ? "கேட்கிறேன்… பேசுங்கள்" : "Listening… speak now"
                  : lang === "ta" ? "இங்கே தட்டச்சு செய்க அல்லது மைக்கை அழுத்தவும்" : "Ask in English or தமிழ்..."
              }
              className="flex-1 min-h-[44px] rounded-full bg-[#F8F7F2] px-4 text-sm text-[#102B2E] ring-1 ring-[#DCE3DD] focus:outline-none focus:ring-2 focus:ring-[#205651]"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              aria-label="Send message"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-[#205651] text-white cursor-pointer disabled:opacity-50 shrink-0"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
