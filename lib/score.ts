import type { CallerStats } from "./stellar";

/**
 * Ranking: total edge (sum of bps) first, then win rate, then number of settled calls.
 * Callers with no settled calls sort last.
 */
export function rankBoard(board: CallerStats[]): CallerStats[] {
  return [...board].sort((a, b) => {
    const sa = a.stats.wins + a.stats.losses;
    const sb = b.stats.wins + b.stats.losses;
    if ((sa === 0) !== (sb === 0)) return sa === 0 ? 1 : -1;
    if (b.stats.totalBps !== a.stats.totalBps) return b.stats.totalBps - a.stats.totalBps;
    const wa = sa ? a.stats.wins / sa : 0;
    const wb = sb ? b.stats.wins / sb : 0;
    if (wb !== wa) return wb - wa;
    return sb - sa;
  });
}
