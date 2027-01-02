import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Fraunces, Plus_Jakarta_Sans, Manrope, JetBrains_Mono, Noto_Sans_Tamil } from "next/font/google";
import { Toaster } from "sonner";
import { CookieConsentBanner } from "@/components/legal/CookieConsentBanner";
import { NavigationHistoryProvider } from "@/components/navigation/NavigationHistoryProvider";
import { VoiceShoppingAssistant } from "@/components/assistant/VoiceShoppingAssistant";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";
import { safeJsonLd } from "@/lib/security";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
  preload: false,
});

const notoTamil = Noto_Sans_Tamil({
  subsets: ["tamil"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-tamil",
  display: "swap",
  preload: false,
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#102B2E",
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
    default: "FissoFish — Fresh Fish, Seafood, Chicken, Mutton & Eggs in Coimbatore",
    template: "%s | FissoFish",
  },
  description:
    "Order fresh sea & dam fish, prawns, crab, chicken, goat mutton & farm eggs from verified local Coimbatore shops. Transparent weights, custom cuts & pickup or delivery.",
  keywords: [
    "FissoFish",
    "fresh fish delivery Coimbatore",
    "seafood delivery Coimbatore",
    "chicken shop near me Coimbatore",
    "mutton shop near me Coimbatore",
    "country eggs Coimbatore",
    "Vanjaram Seer fish online Coimbatore",
    "local fish shop near me",
  ],
  alternates: {
    canonical: "/",
  },
  manifest: "/manifest-customer.json",
  openGraph: {
    type: "website",
    url: LIVE_SITE_URL,
    siteName: "FissoFish",
    title: "FissoFish — Fresh Local Marketplace",
    description:
      "Fresh fish, seafood, chicken, mutton & eggs delivered from trusted local shops in Coimbatore with custom cuts and digital bills.",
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
        name: "FissoFish",
        alternateName: ["Fisso", "Fisso Aqua Marketplace"],
        url: LIVE_SITE_URL,
        logo: `${LIVE_SITE_URL}/icons/customer-logo.png`,
        description:
          "Multi-vendor fresh fish, seafood, chicken, mutton, and eggs marketplace serving Coimbatore.",
      },
      {
        "@type": "WebSite",
        name: "FissoFish",
        alternateName: ["Fisso", "FissoFish Marketplace"],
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
      className={`${fraunces.variable} ${jakarta.variable} ${manrope.variable} ${jetbrains.variable} ${notoTamil.variable} h-full`}
    >
      <body className="min-h-full flex flex-col bg-[#F8F7F2] text-[#102B2E] selection:bg-[#205651]/20 selection:text-[#102B2E]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
        />
        {process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() && (
          <>
            <Script id="fisso-ga4-consent-default" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', wait_for_update: 500 });`}
            </Script>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(
                process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID.trim()
              )}`}
              strategy="afterInteractive"
            />
            <Script id="fisso-ga4-init" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID.trim().replace(/[^A-Za-z0-9-]/g, "")}', { anonymize_ip: true });`}
            </Script>
          </>
        )}
        <NavigationHistoryProvider>
          {children}
          <VoiceShoppingAssistant />
          <CookieConsentBanner />
          <Toaster
            position="top-center"
            toastOptions={{
              style: {
                background: "#102B2E",
                color: "#F8F7F2",
                border: "1px solid rgba(231, 239, 233, 0.25)",
              },
            }}
          />
        </NavigationHistoryProvider>
      </body>
    </html>
  );
}
