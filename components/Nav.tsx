"use client";

import Link from "next/link";
import { short } from "@/lib/format";
import type { Wallet } from "@/lib/wallet";

interface Props {
  wallet: Wallet | null;
  connecting: "burner" | "freighter" | null;
  onConnect?: (k: "burner" | "freighter") => void;
  onDisconnect?: () => void;
}

export default function Nav({ wallet, connecting, onConnect, onDisconnect }: Props) {
  return (
    <header className="nav">
      <div className="container nav-inner">
        <Link href="/" className="logo">
          <svg width="26" height="26" viewBox="0 0 64 64" aria-hidden>
            <rect width="64" height="64" rx="14" fill="#141b33" />
            <path d="M14 40l10-10 8 8 18-18" stroke="#b4ff39" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="50" cy="20" r="5" fill="#b4ff39" />
          </svg>
          CallProof
        </Link>
        <span className="pill">Testnet</span>
        <div className="nav-spacer" />
        {onConnect &&
          (wallet ? (
            <div className="wallet-chip">
              <span className={`dot ${wallet.kind}`} />
              <Link href={`/caller/${wallet.address}`} className="mono">
                {short(wallet.address, 5)}
              </Link>
              <span className="muted small">{wallet.kind === "burner" ? "burner" : "Freighter"}</span>
              <button className="btn ghost tiny" onClick={onDisconnect} title="Disconnect">
                ✕
              </button>
            </div>
          ) : (
            <div className="wallet-actions">
              <button className="btn primary" disabled={!!connecting} onClick={() => onConnect("burner")}>
                {connecting === "burner" ? "Funding…" : "⚡ Try instantly"}
              </button>
              <button className="btn ghost" disabled={!!connecting} onClick={() => onConnect("freighter")}>
                {connecting === "freighter" ? "Connecting…" : "Freighter"}
              </button>
            </div>
          ))}
      </div>
    </header>
  );
}
