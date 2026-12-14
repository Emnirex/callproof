"use client";

import { useState } from "react";
import { ASSETS, DURATIONS, MAX_THESIS } from "@/lib/config";
import { fmtPrice } from "@/lib/format";
import { friendlyError, invoke, openCallArgs, type Direction, type OraclePrice } from "@/lib/stellar";
import type { Wallet } from "@/lib/wallet";

interface Props {
  wallet: Wallet | null;
  prices: Record<string, OraclePrice>;
  connecting: "burner" | "freighter" | null;
  onConnect: (k: "burner" | "freighter") => Promise<Wallet | null>;
  onDone: (id: number, hash: string) => void | Promise<void>;
  onError: (msg: string) => void;
}

export default function CallForm({ wallet, prices, connecting, onConnect, onDone, onError }: Props) {
  const [asset, setAsset] = useState<string>("BTC");
  const [direction, setDirection] = useState<Direction>("Long");
  const [duration, setDuration] = useState<number>(900);
  const [thesis, setThesis] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const w = wallet ?? (await onConnect("burner"));
    if (!w) return;
    setBusy(true);
    try {
      const r = await invoke(w.address, w.sign, "open_call", openCallArgs(w.address, asset, direction, duration, thesis.trim()));
      setThesis("");
      await onDone(Number(r.returnValue), r.hash);
    } catch (e) {
      onError(friendlyError(String((e as Error).message ?? e)));
    } finally {
      setBusy(false);
    }
  };

  const p = prices[asset];
  return (
    <div className="card">
      <div className="card-head">
        <h2>Make a call</h2>
        <span className="muted small">Entry and exit come from the oracle, not from you</span>
      </div>

      <label className="label">Asset</label>
      <div className="chips">
        {ASSETS.map((a) => (
          <button key={a} className={`chip ${asset === a ? "on" : ""}`} onClick={() => setAsset(a)}>
            {a}
          </button>
        ))}
      </div>

      <label className="label">Direction</label>
      <div className="dir">
        <button className={`dir-btn long ${direction === "Long" ? "on" : ""}`} onClick={() => setDirection("Long")}>
          ▲ Long
        </button>
        <button className={`dir-btn short ${direction === "Short" ? "on" : ""}`} onClick={() => setDirection("Short")}>
          ▼ Short
        </button>
      </div>

      <label className="label">Judged in</label>
      <div className="chips">
        {DURATIONS.map((d) => (
          <button key={d.seconds} className={`chip ${duration === d.seconds ? "on" : ""}`} onClick={() => setDuration(d.seconds)}>
            {d.label}
          </button>
        ))}
      </div>

      <label className="label">
        Thesis <span className="muted">(optional, {thesis.length}/{MAX_THESIS})</span>
      </label>
      <textarea
        className="input"
        rows={2}
        maxLength={MAX_THESIS}
        placeholder="Why? e.g. Reclaimed the range high, funding reset"
        value={thesis}
        onChange={(e) => setThesis(e.target.value)}
      />

      <div className="preview">
        <span>
          Oracle price now: <b className="mono">{p ? fmtPrice(p.price) : "…"}</b>
        </span>
        <span className={direction === "Long" ? "up" : "down"}>
          {direction === "Long" ? "Wins if price is higher" : "Wins if price is lower"}
        </span>
      </div>

      <button className="btn primary block" disabled={busy || !!connecting} onClick={submit}>
        {busy
          ? "Writing to Stellar…"
          : wallet
            ? `Post ${asset} ${direction.toLowerCase()} on-chain`
            : "⚡ Post call (creates a free testnet wallet)"}
      </button>
      <p className="muted small center">
        Entry = first oracle price after you post (no front-running a lagging feed). One open call per asset, max 5 open. You can&apos;t delete it, so mean it.
      </p>
    </div>
  );
}
