import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Manrope, JetBrains_Mono } from "next/font/google";
import { Toaster } from "sonner";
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
  themeColor: "#0F2942",
};

export const metadata: Metadata = {
  title: "FISHVERSE Aqua Marketplace — Fresh Dam & Sea Fish Delivered",
  description:
    "Discover trusted local fish shops, compare live Dam & Sea fish rates, track Google Maps delivery ETA, and get instant itemized bills.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "FISHVERSE",
  },
  icons: {
    icon: "/images/fishverse-logo.jpg",
    apple: "/images/fishverse-logo.jpg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${manrope.variable} ${jetbrains.variable} h-full`}
    >
      <body className="min-h-full flex flex-col bg-[#F8FAFC] text-[#0F2942] selection:bg-[#FC8019]/20 selection:text-[#0F2942]">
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
