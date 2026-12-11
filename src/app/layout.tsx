import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#131313",
};
export const metadata: Metadata = {
  title: "MasterTicket",
  description: "Discover live events in the MasterTicket demo.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "MasterTicket",
    statusBarStyle: "black-translucent",
  },
  icons: { apple: { url: "/home-t-v2-180.png", sizes: "180x180", type: "image/png" }, icon: "/masterticket-192.png" },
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
      <body>{children}</body>
    </html>
  );
}
