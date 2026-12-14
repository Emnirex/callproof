import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "CallProof · Receipts, not screenshots",
  description:
    "Trading calls that settle themselves. Post a call on Stellar, the Reflector oracle locks the entry and judges the result. No edits, no deletes, no hedging.",
  openGraph: {
    title: "CallProof · Receipts, not screenshots",
    description: "Oracle-settled, tamper-proof trading calls on Stellar.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${mono.variable}`}>{children}</body>
    </html>
  );
}
