import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Manrope, JetBrains_Mono, Noto_Sans_Tamil } from "next/font/google";
import { Toaster } from "sonner";
import { CookieConsentBanner } from "@/components/legal/CookieConsentBanner";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-manrope",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains",
  display: "swap",
});

const notoTamil = Noto_Sans_Tamil({
  subsets: ["tamil"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-tamil",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#031628",
};

const googleVerificationTokens = Array.from(
  new Set(
    [
      process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim(),
      "KRWjQYxVFT2G6luT2Iu4C9hELY976tEZh81e3YKR8QI",
      "4q_3Nu7m2k-2BxM1E3bv0xCQwKfTVD7Y0-IiVhfV41Y",
    ].filter((v): v is string => Boolean(v))
  )
);

export const metadata: Metadata = {
  metadataBase: new URL(LIVE_SITE_URL),
  title: {
    default: "Fisso — Fresh Dam & Sea Fish Delivery",
    template: "%s | Fisso",
  },
  description:
    "Order fresh Dam & Sea fish from trusted local shops in Gandhipuram, Coimbatore, or manage rates, billing & delivery with Fisso Partner.",
  keywords: [
    "Fisso",
    "Fisso Partner",
    "fresh fish delivery Coimbatore",
    "Gandhipuram fish delivery",
    "Dam fish Coimbatore",
    "Vanjaram Seer fish online",
  ],
  alternates: {
    canonical: "/",
  },
  manifest: "/manifest-customer.json",
  openGraph: {
    type: "website",
    url: LIVE_SITE_URL,
    siteName: "Fisso",
    title: "Fisso — Fresh Dam & Sea Fish",
    description:
      "Fresh Dam & Sea fish delivered from trusted local shops in Coimbatore with live GPS ETA, cut choices, and digital bills.",
    images: [
      {
        url: "/icons/customer-logo.png",
        width: 512,
        height: 512,
        alt: "Fisso — Fresh Dam & Sea Fish",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Fisso — Fresh Dam & Sea Fish",
    description:
      "Discover fresh local fish shops in Coimbatore with custom cuts, live ETA, and instant bills.",
    images: ["/icons/customer-logo.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  ...(googleVerificationTokens.length > 0
    ? { verification: { google: googleVerificationTokens } }
    : {}),
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Fisso",
  },
  icons: {
    icon: [
      { url: "/icons/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/favicon-64x64.png", sizes: "64x64", type: "image/png" },
      { url: "/icons/favicon-96x96.png", sizes: "96x96", type: "image/png" },
      { url: "/icons/favicon-128x128.png", sizes: "128x128", type: "image/png" },
      { url: "/icons/customer-icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/customer-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: [{ url: "/favicon.png", sizes: "64x64", type: "image/png" }],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: "Fisso",
        url: LIVE_SITE_URL,
        logo: `${LIVE_SITE_URL}/icons/customer-logo.png`,
        description:
          "Fresh Dam & Sea fish delivered from trusted local shops in Coimbatore.",
      },
      {
        "@type": "WebSite",
        name: "Fisso",
        alternateName: ["FissoFish", "Fisso Aqua Marketplace"],
        url: LIVE_SITE_URL,
        potentialAction: {
          "@type": "SearchAction",
          target: `${LIVE_SITE_URL}/?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };

  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${manrope.variable} ${jetbrains.variable} ${notoTamil.variable} h-full`}
    >
      <body className="min-h-full flex flex-col bg-[#F8FAFC] text-[#0F2942] selection:bg-[#0EA5E9]/20 selection:text-[#031628]">
        {/* First-paint instant branded splash — prevents blank white frames on load */}
        <div
          id="boot-splash"
          aria-hidden="true"
          className="boot-splash-overlay"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/customer-logo.webp"
            alt=""
            width={72}
            height={72}
            decoding="sync"
            fetchPriority="high"
            style={{
              width: 72,
              height: 72,
              borderRadius: 20,
              objectFit: "cover",
              boxShadow: "0 12px 32px rgba(14,165,233,0.28)",
              border: "1px solid rgba(56,189,248,0.45)",
            }}
          />
          <div style={{ marginTop: 14, fontWeight: 800, fontSize: 22, letterSpacing: "0.02em", color: "#ffffff" }}>
            Fisso
          </div>
          <div style={{ marginTop: 4, fontSize: 12, fontWeight: 600, color: "#94A3B8" }}>
            Fresh Dam &amp; Sea Fish
          </div>
          <div className="boot-splash-bar">
            <div className="boot-splash-bar-fill" />
          </div>
        </div>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
        <CookieConsentBanner />
        <Toaster
          position="top-center"
          toastOptions={{
            style: {
              background: "#031628",
              color: "#ffffff",
              border: "1px solid rgba(14, 165, 233, 0.35)",
            },
          }}
        />
      </body>
    </html>
  );
}
