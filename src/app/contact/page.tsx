"use client";

import { FormEvent, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { DoubleBezelCard, Eyebrow, DemoBadge } from "@/components/MotionPrimitives";
import { MapPin, Mail, Phone, CheckCircle2 } from "lucide-react";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [shopName, setShopName] = useState("");
  const [city, setCity] = useState("Chennai, Tamil Nadu");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#061526] text-white">
      <Navbar />
      <main className="flex-1 pt-32 pb-24">
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-12 items-start">
            <div className="lg:col-span-5 space-y-6">
              <Eyebrow>Contact FISHVERSE</Eyebrow>
              <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
                Partner with us across Tamil Nadu & beyond.
              </h1>
              <p className="text-base leading-relaxed text-[#AAB8C5]">
                Whether you run a single coastal fish counter, a multi-branch retail brand, or a seafood distribution hub, we’d love to understand your workflow.
              </p>

              <div className="space-y-4 pt-4">
                <div className="flex items-start gap-3.5 rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
                  <MapPin className="h-5 w-5 text-[#29D9F2] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-white">Tamil Nadu Launch Hub</p>
                    <p className="text-xs text-[#AAB8C5]">
                      Chennai • Tuticorin • Rameswaram • Nagapattinam
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3.5 rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
                  <Mail className="h-5 w-5 text-[#00C9B7] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-white">Platform Partnerships</p>
                    <a
                      href="mailto:vabnex.innovation@gmail.com"
                      className="text-xs text-[#29D9F2] hover:underline"
                    >
                      vabnex.innovation@gmail.com
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-3.5 rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
                  <Phone className="h-5 w-5 text-[#29D9F2] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-white">Merchant Onboarding</p>
                    <p className="text-xs text-[#AAB8C5]">Monday – Saturday, 7:00 AM – 8:00 PM IST</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <DoubleBezelCard tone="dark" innerClassName="p-6 sm:p-10">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-5 border-b border-white/10">
                  <h2 className="font-display text-xl font-bold text-white">
                    Send us a message
                  </h2>
                  <DemoBadge label="Preview Form" />
                </div>

                {submitted ? (
                  <div className="mt-8 rounded-2xl bg-[#00C9B7]/10 p-6 ring-1 ring-[#00C9B7]/30 space-y-3">
                    <div className="flex items-center gap-2.5 text-[#00C9B7]">
                      <CheckCircle2 className="h-5 w-5" />
                      <h3 className="font-display text-lg font-bold text-white">
                        Thanks, {name}
                      </h3>
                    </div>
                    <p className="text-sm text-[#AAB8C5]">
                      This is an early preview form, so no message was sent yet. Direct contact and CRM routing will connect in the next release.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSubmitted(false)}
                      className="mt-2 rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
                    >
                      Reset Form
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
                          Your Name *
                        </label>
                        <input
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="e.g., Senthil Kumar"
                          className="w-full rounded-xl bg-[#061526] px-4 py-3 text-sm text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-[#29D9F2]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
                          Seafood Shop / Business Name
                        </label>
                        <input
                          value={shopName}
                          onChange={(e) => setShopName(e.target.value)}
                          placeholder="e.g., Marina Fresh Catch"
                          className="w-full rounded-xl bg-[#061526] px-4 py-3 text-sm text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-[#29D9F2]"
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
                          City / Coastal Region
                        </label>
                        <input
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="w-full rounded-xl bg-[#061526] px-4 py-3 text-sm text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-[#29D9F2]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
                          Phone / WhatsApp *
                        </label>
                        <input
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 98400 •••••"
                          className="w-full rounded-xl bg-[#061526] px-4 py-3 text-sm text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-[#29D9F2]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#AAB8C5] mb-1.5">
                        What modules interest you most?
                      </label>
                      <textarea
                        rows={4}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="QR Storefront, Offline POS, Tamil/English AI Ads, TV Signage..."
                        className="w-full rounded-xl bg-[#061526] px-4 py-3 text-sm text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-[#29D9F2]"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full rounded-full bg-gradient-to-r from-[#00C9B7] to-[#29D9F2] py-3.5 text-sm font-bold text-[#061526] shadow-[0_10px_28px_-8px_rgba(41,217,242,0.5)] transition-transform hover:scale-[1.01] cursor-pointer"
                    >
                      Submit Demo Inquiry
                    </button>
                  </form>
                )}
              </DoubleBezelCard>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
