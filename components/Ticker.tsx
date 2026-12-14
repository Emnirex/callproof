"use client";

import { ASSETS } from "@/lib/config";
import { fmtPrice, timeAgo } from "@/lib/format";
import type { OraclePrice } from "@/lib/stellar";

export default function Ticker({ prices }: { prices: Record<string, OraclePrice> }) {
  const latest = Math.max(0, ...Object.values(prices).map((p) => p.timestamp));
  return (
    <div className="ticker">
      <span className="ticker-label">
        Reflector oracle {latest ? <span className="muted">· {timeAgo(latest)}</span> : null}
      </span>
      <div className="ticker-items">
        {ASSETS.map((a) => (
          <span key={a} className="ticker-item">
            <b>{a}</b> <span className="mono">{prices[a] ? fmtPrice(prices[a].price) : "…"}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
