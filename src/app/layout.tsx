import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Manrope, JetBrains_Mono } from "next/font/google";
import { Toaster } from "sonner";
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

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0F2942",
};

const googleVerificationToken = (
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ||
  "KRWjQYxVFT2G6luT2Iu4C9hELY976tEZh81e3YKR8QI"
).trim();

export const metadata: Metadata = {
  metadataBase: new URL(LIVE_SITE_URL),
  title: {
    default: "FISHVERSE — Fresh Dam & Sea Fish Delivery & Seafood Retail Platform",
    template: "%s | FISHVERSE",
  },
  description:
    "Order chemical-free Dam Fish (Rohu, Catla, Murrel) & Sea Fish (Vanjaram, Pomfret, Tiger Prawns) from local Tamil Nadu fish shops, or manage rates, billing & delivery with FISHVERSE.",
  keywords: [
    "FISHVERSE",
    "Fishverse Aqua Marketplace",
    "fresh fish delivery Chennai",
    "Dam fish delivery Tamil Nadu",
    "Vanjaram Seer fish online",
    "seafood shop software",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: LIVE_SITE_URL,
    siteName: "FISHVERSE",
    title: "FISHVERSE — The Ocean. The Knowledge. The Experience.",
    description:
      "Shop fresh Dam & Sea Fish from local coastal & reservoir specialists with live GPS ETA, cut choices, and itemized digital bills.",
    images: [
      {
        url: "/images/seer-fish.webp",
        width: 1200,
        height: 630,
        alt: "FISHVERSE Fresh Seafood Delivery & Retail Technology",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "FISHVERSE — Fresh Dam & Sea Fish Marketplace",
    description:
      "Discover fresh local fish shops across Tamil Nadu with custom cuts, live ETA, and instant bills.",
    images: ["/images/seer-fish.webp"],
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
  ...(googleVerificationToken
    ? { verification: { google: googleVerificationToken } }
    : {}),
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "FISHVERSE",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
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
        name: "FISHVERSE",
        url: LIVE_SITE_URL,
        logo: `${LIVE_SITE_URL}/images/fishverse-logo.jpg`,
        description:
          "Seafood commerce marketplace and digital operations platform for Dam Fish and Sea Fish retailers in Tamil Nadu.",
      },
      {
        "@type": "WebSite",
        name: "FISHVERSE Aqua Marketplace",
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
      className={`${jakarta.variable} ${manrope.variable} ${jetbrains.variable} h-full`}
    >
      <body className="min-h-full flex flex-col bg-[#F8FAFC] text-[#0F2942] selection:bg-[#FC8019]/20 selection:text-[#0F2942]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
        <Toaster
          position="top-center"
          toastOptions={{
            style: {
              background: "#0F2942",
              color: "#ffffff",
              border: "1px solid rgba(252, 128, 25, 0.35)",
            },
          }}
        />
      </body>
    </html>
  );
}
