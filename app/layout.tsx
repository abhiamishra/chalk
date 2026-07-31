import type { Metadata, Viewport } from "next";
import { inter, oswald } from "./fonts";
import "./globals.css";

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
