import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Independent Tribunal — The law, shown openly",
  description: "Legal quirks, people's tribunals and the public record, explained. Every claim links to its primary source. Open data, built for people and for AI.",
  metadataBase: new URL("https://independenttribunal.org"),
  alternates: { canonical: "/" },
  robots: "index, follow, max-image-preview:large, max-snippet:-1",
  openGraph: {
    siteName: "Independent Tribunal", locale: "en_GB", type: "website", url: "/",
    title: "Independent Tribunal — The law, shown openly",
    description: "Build a new system. Help the old one collapse sooner. Evidence and law, analysed from first principles, with a source behind every claim.",
    images: [{ url: "/og/home.jpg", width: 1200, height: 630, type: "image/jpeg", alt: "Build a new system. Help the old one collapse sooner. Independent Tribunal." }],
  },
  twitter: { card: "summary_large_image", site: "@independentTrib", images: ["/og/home.jpg"] },
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><head><link rel="preload" href="/fonts/schibsted-grotesk-latin-wght-normal.woff2" as="font" type="font/woff2" crossOrigin="" /><link rel="stylesheet" href="/site-shell.css" /></head><body>{children}</body></html>;
}
