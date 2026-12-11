import type { Metadata, Viewport } from "next";
import "@fontsource-variable/figtree";
import "./globals.css";
import { NetworkStatus } from "@/components/NetworkStatus";
import { ServiceWorker } from "@/components/ServiceWorker";

export const metadata: Metadata = {
  title: { default: "Frendie – Leuke plannen. Nieuwe vrienden.", template: "%s · Frendie" },
  description: "Vind mensen die zin hebben om samen iets te doen. Frendie is er alleen voor vriendschap.",
  applicationName: "Frendie",
  appleWebApp: { capable: true, title: "Frendie", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#6542d9",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="nl" data-scroll-behavior="smooth" className="h-full antialiased">
      <body className="min-h-full">
        <a href="#inhoud" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:font-semibold">
          Naar de inhoud
        </a>
        <NetworkStatus />
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
