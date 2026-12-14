"use client";

import { useMemo, useState } from "react";
import type { Call, OraclePrice } from "@/lib/stellar";
import CallCard from "./CallCard";
import { useNow } from "./useNow";

type Tab = "open" | "settled" | "all";

interface Props {
  calls: Call[];
  prices: Record<string, OraclePrice>;
  loading: boolean;
  onSettle?: (id: number) => void;
  settling?: number | null;
  me?: string;
  hideCaller?: boolean;
  title?: string;
}

export default function CallFeed({ calls, prices, loading, onSettle, settling, me, hideCaller, title = "Call feed" }: Props) {
  const [tab, setTab] = useState<Tab>("all");
  const now = useNow();
  const shown = useMemo(
    () =>
      calls.filter((c) => (tab === "all" ? true : tab === "open" ? c.status === "Open" : c.status !== "Open")),
    [calls, tab],
  );
  const counts = {
    open: calls.filter((c) => c.status === "Open").length,
    settled: calls.filter((c) => c.status !== "Open").length,
  };

  return (
    <section className="feed">
      <div className="feed-head">
        <h2>{title}</h2>
        <div className="tabs">
          {(["all", "open", "settled"] as Tab[]).map((t) => (
            <button key={t} className={`tab ${tab === t ? "on" : ""}`} onClick={() => setTab(t)}>
              {t === "all" ? `All ${calls.length}` : t === "open" ? `Open ${counts.open}` : `Settled ${counts.settled}`}
            </button>
          ))}
        </div>
      </div>
      {loading ? (
        <div className="calls">{[0, 1, 2].map((i) => <div key={i} className="skeleton tall" />)}</div>
      ) : shown.length === 0 ? (
        <p className="muted">Nothing here yet.</p>
      ) : (
        <div className="calls">
          {shown.map((c) => (
            <CallCard
              key={c.id}
              call={c}
              price={prices[c.asset]}
              now={now}
              me={me}
              onSettle={onSettle}
              settling={settling === c.id}
              hideCaller={hideCaller}
            />
          ))}
        </div>
      )}
    </section>
  );
}
