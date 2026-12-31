import { publishedCountStages } from "@/config/voteCounts";
import Navigation from "@/components/Navigation";
import { CONFIG } from "@/config/config";
import ScrollVisibility from "@/components/ScrollVisibility";
import GoogleAnalytics from "@/components/GoogleAnalytics";
import type { Metadata } from "next";
import { Noto_Sans_JP } from "next/font/google";
import "./globals.css";

const notoSansJP = Noto_Sans_JP({
  variable: "--font-noto-sans-jp",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

const { name: title, description } = CONFIG.event;
const { ogp } = CONFIG.images;
const siteUrl = CONFIG.siteUrl.trim();

export const metadata: Metadata = {
  title,
  description,
  metadataBase:
    /^https?:\/\//i.test(siteUrl) && URL.canParse(siteUrl) ? new URL(siteUrl) : undefined,
  icons: {
    icon: [
      { url: "/icons/icon-72x72.png", sizes: "72x72", type: "image/png" },
      { url: "/icons/icon-96x96.png", sizes: "96x96", type: "image/png" },
      { url: "/icons/icon-128x128.png", sizes: "128x128", type: "image/png" },
      { url: "/icons/icon-144x144.png", sizes: "144x144", type: "image/png" },
      { url: "/icons/icon-152x152.png", sizes: "152x152", type: "image/png" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-384x384.png", sizes: "384x384", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" }],
  },
  openGraph: {
    title,
    description,
    images: [{ url: ogp.src, width: ogp.width, height: ogp.height }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [ogp.src],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ja"
      className={`${notoSansJP.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full">
        <Navigation showVoteCounts={publishedCountStages().length > 0}>{children}</Navigation>

        <GoogleAnalytics gaId={CONFIG.googleAnalyticsId} />
        <ScrollVisibility />
      </body>
    </html>
  );
}
