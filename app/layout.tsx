import type { Metadata, Viewport } from "next";
import { inter, oswald } from "./fonts";
import "./globals.css";

// Every page reads live DB state (settings/session/plan) — none of them
// should ever be statically generated at build time, which would bake in
// stale data and, on hosts without DATABASE_URL at build time, fail outright.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Chalk",
  description: "A mobile-first workout coach.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#15171a",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${oswald.variable}`}>
      <body>{children}</body>
    </html>
  );
}
