import { fmtBps, winRate } from "./format";
import type { Call, Stats } from "./stellar";

/** Deterministic verdict used when no LLM key is configured (or the LLM fails). */
export function ruleVerdict(stats: Stats, calls: Call[]): string {
  const settled = stats.wins + stats.losses;
  if (settled === 0) {
    return stats.open > 0
      ? `No settled calls yet, ${stats.open} still open. Come back after expiry: the oracle decides, not the caller.`
      : "No calls on record. Nothing to verify yet.";
  }
  const wr = winRate(stats.wins, stats.losses) ?? 0;
  const avg = Math.round(stats.totalBps / settled);
  const assets = new Map<string, number>();
  calls.forEach((c) => assets.set(c.asset, (assets.get(c.asset) ?? 0) + 1));
  const fav = [...assets.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const sample = settled < 10 ? ` Small sample (${settled} settled), so treat this as early signal, not proof of skill.` : "";
  const quality =
    stats.totalBps > 0 && wr >= 55
      ? "Positive edge and a winning hit rate."
      : stats.totalBps > 0
        ? "Net positive, but it comes from a few big winners rather than consistency."
        : wr >= 50
          ? "Wins often but the losers are bigger than the winners."
          : "Negative edge so far. Fading may beat following.";
  return `${wr}% win rate over ${settled} settled calls, ${fmtBps(stats.totalBps)} total edge (${fmtBps(avg)} per call). Best ${fmtBps(stats.bestBps)}, worst ${fmtBps(stats.worstBps)}. ${quality}${fav ? ` Trades ${fav} most.` : ""}${sample}`;
}

export function verdictPrompt(address: string, stats: Stats, calls: Call[]): string {
  const rows = calls
    .slice(0, 30)
    .map(
      (c) =>
        `#${c.id} ${c.asset} ${c.direction} ${Math.round((c.expiry - c.entryTime) / 60)}min status=${c.status} result=${c.status === "Open" ? "open" : fmtBps(c.pnlBps)} thesis="${c.thesis.replace(/"/g, "'")}"`,
    )
    .join("\n");
  return `You are a blunt, fair crypto trading-desk analyst. Judge this trader ONLY from their on-chain, oracle-settled call record below. Do not invent numbers. Write 3 short sentences in plain English for a crypto trader: (1) how good the record really is, accounting for sample size, (2) a pattern you notice (assets, direction, timeframe, thesis quality), (3) whether to follow, fade, or wait for more data. No financial-advice disclaimers, no markdown.

Trader: ${address}
Stats: calls=${stats.calls} open=${stats.open} wins=${stats.wins} losses=${stats.losses} voids=${stats.voids} total_edge=${fmtBps(stats.totalBps)} best=${fmtBps(stats.bestBps)} worst=${fmtBps(stats.worstBps)} streak=${stats.streak} best_streak=${stats.bestStreak}
Calls (newest first):
${rows || "(none)"}`;
}
