import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PriceProvider } from "./pricing";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#131313",
};
const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
export const metadata: Metadata = {
  title: "MasterTicket",
  description: "Discover live events in the MasterTicket demo.",
  manifest: base + "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "MasterTicket",
    statusBarStyle: "black-translucent",
  },
  icons: { apple: { url: base + "/home-t-v2-180.png", sizes: "180x180", type: "image/png" }, icon: base + "/home-t-v2-192.png" },
  other: { "apple-mobile-web-app-capable": "yes" },
  robots: { index: false, follow: false },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body><PriceProvider>{children}</PriceProvider></body>
    </html>
  );
}
