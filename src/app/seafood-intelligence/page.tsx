import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Eyebrow } from "@/components/MotionPrimitives";
import { OceanCanvas } from "@/components/OceanCanvas";
import { OceanVideoBackdrop } from "@/components/OceanVideoBackdrop";
import { SeafoodIntelPanel } from "@/components/dashboard/SeafoodIntelPanel";

export default function SeafoodIntelligencePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#061526] text-white">
      <Navbar />
      <main className="flex-1">
        <section className="relative overflow-hidden bg-[#030E1C] py-20 lg:py-24 text-center">
          <OceanVideoBackdrop opacityClass="opacity-50" />
          <OceanCanvas />
          <div className="relative z-10 mx-auto max-w-4xl px-6 space-y-4">
            <Eyebrow>Seafood Intelligence</Eyebrow>
            <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
              Species knowledge, cooking craft & nutrition.
            </h1>
            <p className="mx-auto max-w-2xl text-base text-[#AAB8C5]">
              Explore Tamil, English, and scientific names, habitat details, 3D specimen geometry, and verified nutrition estimates per 100 g edible portion.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 pb-24 lg:px-8">
          <SeafoodIntelPanel />
        </section>
      </main>
      <Footer />
    </div>
  );
}
