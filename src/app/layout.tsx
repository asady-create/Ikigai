import type { Metadata, Viewport } from "next";
import { DM_Sans, Syne, Geist_Mono } from "next/font/google";
import { IkigaiProvider } from "@/components/providers/ikigai-provider";
import { AppShell } from "@/components/layout/app-shell";
import "./globals.css";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const syne = Syne({
  variable: "--font-syne",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  applicationName: "Ikigai 2.0",
  title: {
    default: "Ikigai 2.0",
    template: "%s · Ikigai 2.0",
  },
  description:
    "A private purpose map: what you want, skills you have and lack, how you want to be rewarded, and what you’ll deliver.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Ikigai",
    statusBarStyle: "black-translucent",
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
  formatDetection: {
    telephone: false,
  },
  other: {
    "apple-mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f3f4f6",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${dmSans.variable} ${syne.variable} ${geistMono.variable} antialiased`}
      >
        <IkigaiProvider>
          <AppShell>{children}</AppShell>
        </IkigaiProvider>
      </body>
    </html>
  );
}
