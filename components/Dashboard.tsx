"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ASSETS, CONTRACT_ID, EXPLORER, ORACLE_ID } from "@/lib/config";
import {
  friendlyError,
  getBoard,
  getOraclePrices,
  getRecentCalls,
  invoke,
  settleArgs,
  type Call,
  type CallerStats,
  type OraclePrice,
} from "@/lib/stellar";
import { connectBurner, connectFreighter, forgetBurner, hasSavedBurner, type Wallet } from "@/lib/wallet";
import { rankBoard } from "@/lib/score";
import Nav from "./Nav";
import Ticker from "./Ticker";
import CallForm from "./CallForm";
import Leaderboard from "./Leaderboard";
import CallFeed from "./CallFeed";
import Toasts, { type Toast } from "./Toasts";

export default function Dashboard() {
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [connecting, setConnecting] = useState<"burner" | "freighter" | null>(null);
  const [calls, setCalls] = useState<Call[]>([]);
  const [board, setBoard] = useState<CallerStats[]>([]);
  const [prices, setPrices] = useState<Record<string, OraclePrice>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [settling, setSettling] = useState<number | null>(null);

  const toast = useCallback((t: Omit<Toast, "id">) => {
    const id = Date.now() + Math.random();
    setToasts((xs) => [...xs, { ...t, id }]);
    setTimeout(() => setToasts((xs) => xs.filter((x) => x.id !== id)), 9000);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [c, b, p] = await Promise.all([getRecentCalls(50), getBoard(50), getOraclePrices(ASSETS)]);
      setCalls(c);
      setBoard(b);
      setPrices(p);
      setLoadError(null);
    } catch (e) {
      setLoadError(friendlyError(String((e as Error).message ?? e)));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 15_000);
    return () => clearInterval(t);
  }, [refresh]);

  // Silently restore a saved burner wallet.
  useEffect(() => {
    if (hasSavedBurner()) connectBurner().then(setWallet).catch(() => {});
  }, []);

  const connect = useCallback(
    async (kind: "burner" | "freighter"): Promise<Wallet | null> => {
      setConnecting(kind);
      try {
        const w = kind === "burner" ? await connectBurner() : await connectFreighter();
        setWallet(w);
        if (kind === "burner") toast({ kind: "ok", text: "Burner wallet ready and funded with test XLM." });
        return w;
      } catch (e) {
        toast({ kind: "err", text: String((e as Error).message ?? e) });
        return null;
      } finally {
        setConnecting(null);
      }
    },
    [toast],
  );

  const disconnect = useCallback(() => {
    if (wallet?.kind === "burner") forgetBurner();
    setWallet(null);
  }, [wallet]);

  const settle = useCallback(
    async (id: number) => {
      const w = wallet ?? (await connect("burner"));
      if (!w) return;
      setSettling(id);
      try {
        const r = await invoke(w.address, w.sign, "settle", settleArgs(id));
        toast({ kind: "ok", text: `Call #${id} settled by the oracle.`, hash: r.hash });
        await refresh();
      } catch (e) {
        toast({ kind: "err", text: friendlyError(String((e as Error).message ?? e)) });
      } finally {
        setSettling(null);
      }
    },
    [wallet, connect, toast, refresh],
  );

  const ranked = useMemo(() => rankBoard(board), [board]);
  const totals = useMemo(() => {
    const t = board.reduce(
      (acc, b) => ({ wins: acc.wins + b.stats.wins, losses: acc.losses + b.stats.losses, open: acc.open + b.stats.open }),
      { wins: 0, losses: 0, open: 0 },
    );
    return { ...t, callers: board.length, calls: calls.length ? calls[0].id : 0 };
  }, [board, calls]);

  return (
    <>
      <Nav wallet={wallet} connecting={connecting} onConnect={connect} onDisconnect={disconnect} />
      <main className="container">
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">Live on Stellar testnet · settled by Reflector oracle</span>
            <h1>
              Receipts, <span className="accent">not screenshots.</span>
            </h1>
            <p className="lead">
              Anyone can post a green PnL screenshot. CallProof makes traders put the call on-chain first. The oracle
              sets the entry and exit prices, judges the result at expiry, and every win and loss stays on the record forever.
            </p>
            <div className="hero-stats">
              <Stat label="Calls on-chain" value={totals.calls} />
              <Stat label="Callers" value={totals.callers} />
              <Stat label="Open now" value={totals.open} />
              <Stat
                label="Network win rate"
                value={totals.wins + totals.losses ? `${Math.round((totals.wins / (totals.wins + totals.losses)) * 100)}%` : "–"}
              />
            </div>
          </div>
          <ol className="how">
            <li>
              <b>Call it.</b> Pick an asset, long or short, and when it gets judged (5m to 23h).
            </li>
            <li>
              <b>Oracle sets entry.</b> Entry is the first Reflector price published after you post. No faking it, no front-running a lagging feed.
            </li>
            <li>
              <b>Anyone settles.</b> After expiry, anyone can settle against the oracle price for that exact window.
            </li>
            <li>
              <b>Record is forever.</b> No edits, no deletes, no holding both sides. Win rate and edge are public.
            </li>
          </ol>
        </section>

        <Ticker prices={prices} />

        {loadError && <div className="banner err">Could not reach Stellar RPC: {loadError}</div>}

        <section className="grid">
          <CallForm
            wallet={wallet}
            prices={prices}
            connecting={connecting}
            onConnect={connect}
            onDone={async (id, hash) => {
              toast({ kind: "ok", text: `Call #${id} is on-chain. Entry locked by the oracle.`, hash });
              await refresh();
            }}
            onError={(text) => toast({ kind: "err", text })}
          />
          <Leaderboard board={ranked} loading={loading} me={wallet?.address} />
        </section>

        <CallFeed calls={calls} prices={prices} loading={loading} onSettle={settle} settling={settling} me={wallet?.address} />

        <footer className="footer">
          <div>
            Contract{" "}
            <a href={`${EXPLORER}/contract/${CONTRACT_ID}`} target="_blank" rel="noreferrer" className="mono">
              {CONTRACT_ID.slice(0, 8)}…{CONTRACT_ID.slice(-6)}
            </a>{" "}
            · Oracle{" "}
            <a href={`${EXPLORER}/contract/${ORACLE_ID}`} target="_blank" rel="noreferrer" className="mono">
              Reflector
            </a>{" "}
            · Stellar testnet. Test funds only, nothing here is financial advice.
          </div>
          <div>
            <a href="https://github.com/Emnirex/callproof" target="_blank" rel="noreferrer">
              Source on GitHub
            </a>
          </div>
        </footer>
      </main>
      <Toasts toasts={toasts} />
    </>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="stat">
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}
