"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EXPLORER } from "@/lib/config";
import { fmtBps, short, winRate } from "@/lib/format";
import { friendlyError, getCallsOf, getOraclePrices, getStats, type Call, type OraclePrice, type Stats } from "@/lib/stellar";
import Nav from "./Nav";
import CallFeed from "./CallFeed";

export default function CallerProfile({ address }: { address: string }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [calls, setCalls] = useState<Call[]>([]);
  const [prices, setPrices] = useState<Record<string, OraclePrice>>({});
  const [error, setError] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<{ verdict: string; source: string } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [s, c] = await Promise.all([getStats(address), getCallsOf(address, 50)]);
        setStats(s);
        setCalls(c);
        setPrices(await getOraclePrices([...new Set(c.map((x) => x.asset))]));
      } catch (e) {
        setError(friendlyError(String((e as Error).message ?? e)));
      }
    })();
    fetch("/api/verdict", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ address }) })
      .then((r) => r.json())
      .then((v) => v?.verdict && setVerdict(v))
      .catch(() => {});
  }, [address]);

  const settled = stats ? stats.wins + stats.losses : 0;
  const wr = stats ? winRate(stats.wins, stats.losses) : null;
  const pageUrl = typeof window !== "undefined" ? window.location.href : "";
  const shareText = stats
    ? `My trading calls are on-chain, settled by an oracle, no screenshots needed 🧾\n\n${stats.wins}W / ${stats.losses}L${wr !== null ? ` · ${wr}% win rate` : ""} · ${fmtBps(stats.totalBps)} total edge\n\nVerify it yourself on CallProof (built on @StellarOrg):`
    : "";
  const shareHref = `https://x.com/intent/post?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(pageUrl)}`;

  return (
    <>
      <Nav wallet={null} connecting={null} />
      <main className="container">
        <Link href="/" className="muted small">
          ← Back to leaderboard
        </Link>
        {error && <div className="banner err">{error}</div>}

        <section className="profile">
          <div className="proof-card">
            <div className="proof-top">
              <span className="eyebrow">On-chain track record</span>
              <span className="pill">Verified by Reflector oracle</span>
            </div>
            <a className="mono addr" href={`${EXPLORER}/account/${address}`} target="_blank" rel="noreferrer">
              {short(address, 8)} ↗
            </a>
            <div className="proof-grid">
              <Big label="Win rate" value={wr === null ? "–" : `${wr}%`} />
              <Big label="Wins / Losses" value={stats ? `${stats.wins} / ${stats.losses}` : "…"} />
              <Big
                label="Total edge"
                value={stats ? fmtBps(stats.totalBps) : "…"}
                tone={stats ? (stats.totalBps > 0 ? "up" : stats.totalBps < 0 ? "down" : "") : ""}
              />
              <Big label="Avg / call" value={stats && settled ? fmtBps(Math.round(stats.totalBps / settled)) : "–"} />
              <Big label="Best / Worst" value={stats && settled ? `${fmtBps(stats.bestBps)} / ${fmtBps(stats.worstBps)}` : "–"} />
              <Big label="Best streak" value={stats ? String(stats.bestStreak) : "…"} />
            </div>
            <div className="proof-actions">
              <a className="btn primary" href={shareHref} target="_blank" rel="noreferrer">
                Share on X
              </a>
              <button
                className="btn ghost"
                onClick={() => {
                  navigator.clipboard.writeText(pageUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? "Copied" : "Copy link"}
              </button>
            </div>
          </div>

          <div className="card verdict">
            <div className="card-head">
              <h2>Analyst verdict</h2>
              <span className="muted small">{verdict ? (verdict.source === "ai" ? "AI, from on-chain data only" : "Rule-based") : ""}</span>
            </div>
            <p>{verdict ? verdict.verdict : "Reading the record…"}</p>
            {stats && stats.open > 0 && <p className="muted small">{stats.open} call(s) still open and not counted yet.</p>}
          </div>
        </section>

        <CallFeed calls={calls} prices={prices} loading={!stats && !error} hideCaller title="Calls" />
      </main>
    </>
  );
}

function Big({ label, value, tone = "" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="big">
      <div className={`big-v mono ${tone}`}>{value}</div>
      <div className="big-k">{label}</div>
    </div>
  );
}
