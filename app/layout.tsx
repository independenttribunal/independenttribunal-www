import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Independent Tribunal — The law, shown openly",
  description: "Legal quirks, people's tribunals and the public record, explained. Every claim links to its primary source. Open data, built for people and for AI.",
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><head><link rel="preload" href="/fonts/schibsted-grotesk-latin-wght-normal.woff2" as="font" type="font/woff2" crossOrigin="" /><link rel="stylesheet" href="/site-shell.css" /></head><body>{children}</body></html>;
}
