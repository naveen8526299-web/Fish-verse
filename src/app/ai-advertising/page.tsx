import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Eyebrow } from "@/components/MotionPrimitives";
import { OceanCanvas } from "@/components/OceanCanvas";
import { OceanVideoBackdrop } from "@/components/OceanVideoBackdrop";
import { AiAdsPanel } from "@/components/dashboard/AiAdsAndTvPanel";

export default function AiAdvertisingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#061526] text-white">
      <Navbar />
      <main className="flex-1">
        <section className="relative overflow-hidden bg-[#030E1C] py-20 lg:py-24 text-center">
          <OceanVideoBackdrop opacityClass="opacity-50" />
          <OceanCanvas />
          <div className="relative z-10 mx-auto max-w-4xl px-6 space-y-4">
            <Eyebrow>AI Advertising Studio</Eyebrow>
            <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
              Bilingual seafood campaigns in minutes.
            </h1>
            <p className="mx-auto max-w-2xl text-base text-[#AAB8C5]">
              Select a product, set today&apos;s rate and offer, and preview Tamil, English, or Tamil + English creatives before owner approval.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 pb-24 lg:px-8">
          <AiAdsPanel />
        </section>
      </main>
      <Footer />
    </div>
  );
}
