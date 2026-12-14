"use client";

import Link from "next/link";
import { fmtBps, short, winRate } from "@/lib/format";
import type { CallerStats } from "@/lib/stellar";

export default function Leaderboard({ board, loading, me }: { board: CallerStats[]; loading: boolean; me?: string }) {
  return (
    <div className="card">
      <div className="card-head">
        <h2>Leaderboard</h2>
        <span className="muted small">Ranked by total edge, from on-chain results</span>
      </div>
      {loading ? (
        <div className="skeleton-list">{[0, 1, 2].map((i) => <div key={i} className="skeleton" />)}</div>
      ) : board.length === 0 ? (
        <p className="muted">No callers yet. Be the first.</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>#</th>
              <th>Caller</th>
              <th>W / L</th>
              <th>Win rate</th>
              <th>Edge</th>
              <th>Streak</th>
            </tr>
          </thead>
          <tbody>
            {board.map((b, i) => {
              const wr = winRate(b.stats.wins, b.stats.losses);
              return (
                <tr key={b.caller} className={b.caller === me ? "me" : ""}>
                  <td className="muted">{i + 1}</td>
                  <td>
                    <Link href={`/caller/${b.caller}`} className="mono">
                      {short(b.caller, 4)}
                    </Link>
                    {b.caller === me && <span className="tag">you</span>}
                    {b.stats.open > 0 && <span className="muted small"> · {b.stats.open} open</span>}
                  </td>
                  <td className="mono">
                    <span className="up">{b.stats.wins}</span> / <span className="down">{b.stats.losses}</span>
                  </td>
                  <td>{wr === null ? <span className="muted">–</span> : <Bar pct={wr} />}</td>
                  <td className={`mono ${b.stats.totalBps > 0 ? "up" : b.stats.totalBps < 0 ? "down" : ""}`}>
                    {fmtBps(b.stats.totalBps)}
                  </td>
                  <td className="mono">
                    {b.stats.streak > 0 ? `🔥${b.stats.streak}` : b.stats.streak < 0 ? `❄${-b.stats.streak}` : "–"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

function Bar({ pct }: { pct: number }) {
  return (
    <div className="bar" title={`${pct}%`}>
      <div className="bar-fill" style={{ width: `${pct}%` }} />
      <span>{pct}%</span>
    </div>
  );
}
