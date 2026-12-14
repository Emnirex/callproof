export const short = (a: string, n = 4) => (a.length > 2 * n + 1 ? `${a.slice(0, n)}…${a.slice(-n)}` : a);

export function fmtPrice(p: number): string {
  if (!Number.isFinite(p) || p === 0) return "–";
  const digits = p >= 1000 ? 2 : p >= 1 ? 3 : p >= 0.01 ? 4 : 6;
  return "$" + p.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export const fmtBps = (bps: number) => `${bps > 0 ? "+" : ""}${(bps / 100).toFixed(2)}%`;

export function fmtDuration(sec: number): string {
  if (sec <= 0) return "0s";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s.toString().padStart(2, "0")}s`;
  return `${s}s`;
}

export function timeAgo(ts: number, now = Date.now() / 1000): string {
  const d = Math.max(0, now - ts);
  if (d < 60) return "just now";
  if (d < 3600) return `${Math.floor(d / 60)}m ago`;
  if (d < 86400) return `${Math.floor(d / 3600)}h ago`;
  return `${Math.floor(d / 86400)}d ago`;
}

/** Live (unsettled) move in bps from the caller's side. */
export function liveBps(direction: "Long" | "Short", entry: number, now: number): number {
  if (!entry || !now) return 0;
  const raw = ((now - entry) / entry) * 10_000;
  return Math.trunc(direction === "Long" ? raw : -raw);
}

export const winRate = (wins: number, losses: number) =>
  wins + losses === 0 ? null : Math.round((wins / (wins + losses)) * 100);
