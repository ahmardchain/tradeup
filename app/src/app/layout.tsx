import type { Metadata } from "next";
import { Geist_Mono, Inter } from "next/font/google";
import { BufferPolyfill } from "@/components/BufferPolyfill";
import "./globals.css";

const sans = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const mono = Geist_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Tradeup",
  description: "Trade in 3–5 duplicate collectible cards for one rarer card you own on Solana.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${sans.variable} ${mono.variable}`}>
        <BufferPolyfill />
        {children}
      </body>
    </html>
  );
}
