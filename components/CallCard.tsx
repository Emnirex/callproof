"use client";

import Link from "next/link";
import { fmtBps, fmtDuration, fmtPrice, liveBps, short, timeAgo } from "@/lib/format";
import type { Call, OraclePrice } from "@/lib/stellar";

interface Props {
  call: Call;
  price?: OraclePrice;
  now: number;
  me?: string;
  onSettle?: (id: number) => void;
  settling?: boolean;
  hideCaller?: boolean;
}

export default function CallCard({ call: c, price, now, me, onSettle, settling, hideCaller }: Props) {
  const open = c.status === "Open";
  const remaining = c.expiry - now;
  const expired = open && remaining <= 0;
  const bps = open ? liveBps(c.direction, c.entryPrice, price?.price ?? 0) : c.pnlBps;
  const tone = bps > 0 ? "up" : bps < 0 ? "down" : "";

  return (
    <div className={`call ${c.status.toLowerCase()}`}>
      <div className="call-top">
        <span className="call-asset">{c.asset}</span>
        <span className={`badge ${c.direction === "Long" ? "long" : "short"}`}>
          {c.direction === "Long" ? "▲ LONG" : "▼ SHORT"}
        </span>
        <span className={`status ${c.status.toLowerCase()}`}>
          {open ? (expired ? "Ready to settle" : "Open") : c.status === "Won" ? "✓ Won" : c.status === "Lost" ? "✗ Lost" : "Void"}
        </span>
        <span className="muted small call-id">#{c.id}</span>
      </div>

      {c.thesis && <p className="thesis">“{c.thesis}”</p>}

      <div className="call-nums">
        <div>
          <div className="k" title={open ? "Indicative. The official entry is the first oracle price published after the call was opened, locked at settlement." : "First oracle price published after the call was opened"}>
            {open ? "Entry*" : "Entry"}
          </div>
          <div className="v mono">{fmtPrice(c.entryPrice)}</div>
        </div>
        <div>
          <div className="k">{open ? "Now" : "Exit"}</div>
          <div className="v mono">{fmtPrice(open ? (price?.price ?? 0) : c.exitPrice)}</div>
        </div>
        <div>
          <div className="k">{open ? "Live" : "Result"}</div>
          <div className={`v mono ${tone}`}>{c.status === "Void" ? "–" : fmtBps(bps)}</div>
        </div>
      </div>

      <div className="call-foot">
        {!hideCaller && (
          <Link href={`/caller/${c.caller}`} className="mono small">
            {short(c.caller, 4)}
            {c.caller === me ? " (you)" : ""}
          </Link>
        )}
        <span className="muted small">
          {open ? (expired ? `expired ${timeAgo(c.expiry, now)}` : `judged in ${fmtDuration(remaining)}`) : `settled · ${timeAgo(c.exitTime || c.expiry, now)}`}
        </span>
        {expired && onSettle && (
          <button className="btn primary tiny" disabled={settling} onClick={() => onSettle(c.id)}>
            {settling ? "Settling…" : "Settle"}
          </button>
        )}
      </div>
    </div>
  );
}
