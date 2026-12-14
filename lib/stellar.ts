import {
  Account,
  Address,
  BASE_FEE,
  Contract,
  Keypair,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import { CONTRACT_ID, NETWORK_PASSPHRASE, ORACLE_DECIMALS, ORACLE_ID, RPC_URL } from "./config";

export type Direction = "Long" | "Short";
export type Status = "Open" | "Won" | "Lost" | "Void";

export interface Call {
  id: number;
  caller: string;
  asset: string;
  direction: Direction;
  entryPrice: number;
  entryTime: number;
  /** Ledger time the call was opened. */
  openedAt: number;
  expiry: number;
  thesis: string;
  status: Status;
  exitPrice: number;
  exitTime: number;
  pnlBps: number;
}

export interface Stats {
  calls: number;
  open: number;
  wins: number;
  losses: number;
  voids: number;
  totalBps: number;
  bestBps: number;
  worstBps: number;
  streak: number;
  bestStreak: number;
}

export interface CallerStats {
  caller: string;
  stats: Stats;
}

export interface OraclePrice {
  price: number;
  timestamp: number;
}

export const server = new rpc.Server(RPC_URL);

// ---------- decoding ----------

const num = (v: unknown): number => (typeof v === "bigint" ? Number(v) : Number(v ?? 0));
const price = (v: unknown): number => num(v) / 10 ** ORACLE_DECIMALS;
const enumName = <T extends string>(v: unknown): T => (Array.isArray(v) ? v[0] : v) as T;

/* eslint-disable @typescript-eslint/no-explicit-any */
export function parseCall(r: any): Call {
  return {
    id: num(r.id),
    caller: String(r.caller),
    asset: String(r.asset),
    direction: enumName<Direction>(r.direction),
    entryPrice: price(r.entry_price),
    entryTime: num(r.entry_time),
    openedAt: num(r.opened_at),
    expiry: num(r.expiry),
    thesis: String(r.thesis ?? ""),
    status: enumName<Status>(r.status),
    exitPrice: price(r.exit_price),
    exitTime: num(r.exit_time),
    pnlBps: num(r.pnl_bps),
  };
}

export function parseStats(r: any): Stats {
  return {
    calls: num(r.calls),
    open: num(r.open),
    wins: num(r.wins),
    losses: num(r.losses),
    voids: num(r.voids),
    totalBps: num(r.total_bps),
    bestBps: num(r.best_bps),
    worstBps: num(r.worst_bps),
    streak: num(r.streak),
    bestStreak: num(r.best_streak),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// ---------- reads (simulation only, no wallet needed) ----------

const readSource = () => new Account(Keypair.random().publicKey(), "0");

async function simulateRead(contractId: string, method: string, ...args: xdr.ScVal[]): Promise<unknown> {
  const tx = new TransactionBuilder(readSource(), { fee: BASE_FEE, networkPassphrase: NETWORK_PASSPHRASE })
    .addOperation(new Contract(contractId).call(method, ...args))
    .setTimeout(30)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) throw new Error(friendlyError(sim.error));
  if (!sim.result) throw new Error("Empty simulation result");
  return scValToNative(sim.result.retval);
}

const u32 = (n: number) => nativeToScVal(n, { type: "u32" });
const u64 = (n: number) => nativeToScVal(n, { type: "u64" });

export async function getCallCount(): Promise<number> {
  return num(await simulateRead(CONTRACT_ID, "call_count"));
}

export async function getRecentCalls(limit = 50): Promise<Call[]> {
  const raw = (await simulateRead(CONTRACT_ID, "recent_calls", u32(limit))) as unknown[];
  return raw.map(parseCall);
}

export async function getCallsOf(caller: string, limit = 50): Promise<Call[]> {
  const raw = (await simulateRead(CONTRACT_ID, "calls_of", new Address(caller).toScVal(), u32(limit))) as unknown[];
  return raw.map(parseCall);
}

export async function getStats(caller: string): Promise<Stats> {
  return parseStats(await simulateRead(CONTRACT_ID, "stats", new Address(caller).toScVal()));
}

export async function getBoard(limit = 50): Promise<CallerStats[]> {
  const raw = (await simulateRead(CONTRACT_ID, "board", u32(limit))) as { caller: string; stats: unknown }[];
  return raw.map((r) => ({ caller: String(r.caller), stats: parseStats(r.stats) }));
}

const oracleAsset = (symbol: string) =>
  xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("Other"), xdr.ScVal.scvSymbol(symbol)]);

export async function getOraclePrice(symbol: string): Promise<OraclePrice | null> {
  const r = (await simulateRead(ORACLE_ID, "lastprice", oracleAsset(symbol))) as
    | { price: bigint; timestamp: bigint }
    | null
    | undefined;
  if (!r) return null;
  return { price: price(r.price), timestamp: num(r.timestamp) };
}

export async function getOraclePrices(symbols: readonly string[]): Promise<Record<string, OraclePrice>> {
  const out: Record<string, OraclePrice> = {};
  const results = await Promise.allSettled(symbols.map((s) => getOraclePrice(s)));
  results.forEach((r, i) => {
    if (r.status === "fulfilled" && r.value) out[symbols[i]] = r.value;
  });
  return out;
}

// ---------- writes ----------

export type Signer = (txXdr: string) => Promise<string>;

export interface TxResult {
  hash: string;
  returnValue: unknown;
}

/** Build, simulate (to attach auth + fees), sign and submit a contract call, then wait for it. */
export async function invoke(
  publicKey: string,
  sign: Signer,
  method: string,
  args: xdr.ScVal[],
): Promise<TxResult> {
  const account = await server.getAccount(publicKey);
  const built = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: NETWORK_PASSPHRASE })
    .addOperation(new Contract(CONTRACT_ID).call(method, ...args))
    .setTimeout(60)
    .build();
  let prepared;
  try {
    prepared = await server.prepareTransaction(built);
  } catch (e) {
    throw new Error(friendlyError(String((e as Error)?.message ?? e)));
  }
  const signedXdr = await sign(prepared.toXDR());
  const signed = TransactionBuilder.fromXDR(signedXdr, NETWORK_PASSPHRASE);
  const sent = await server.sendTransaction(signed);
  if (sent.status === "ERROR") throw new Error("Network rejected the transaction");
  const final = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (final.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new Error(`Transaction failed (${final.status}). Hash: ${sent.hash}`);
  }
  const rv = "returnValue" in final && final.returnValue ? scValToNative(final.returnValue) : null;
  return { hash: sent.hash, returnValue: rv };
}

export function openCallArgs(
  caller: string,
  asset: string,
  direction: Direction,
  duration: number,
  thesis: string,
): xdr.ScVal[] {
  return [
    new Address(caller).toScVal(),
    xdr.ScVal.scvSymbol(asset),
    xdr.ScVal.scvVec([xdr.ScVal.scvSymbol(direction)]),
    u64(duration),
    nativeToScVal(thesis, { type: "string" }),
  ];
}

export const settleArgs = (id: number): xdr.ScVal[] => [u64(id)];

// ---------- errors ----------

const CONTRACT_ERRORS: Record<number, string> = {
  1: "Invalid contract config.",
  2: "That duration is not allowed (5 minutes to 23 hours).",
  3: "Thesis is too long (max 140 characters).",
  4: "The oracle does not price that asset.",
  5: "The oracle price is stale right now. Try again in a minute.",
  6: "You already have an open call on this asset. No hedging both sides.",
  7: "You have the maximum of 5 open calls. Settle one first.",
  8: "Call not found.",
  9: "This call is already settled.",
  10: "This call has not expired yet.",
  11: "The oracle has not published the settlement price yet. Try again in a few minutes.",
  12: "The oracle returned a bad price.",
};

export function friendlyError(message: string): string {
  const m = message.match(/Error\(Contract, #(\d+)\)/);
  if (m) return CONTRACT_ERRORS[Number(m[1])] ?? `Contract error #${m[1]}`;
  return message.length > 220 ? message.slice(0, 220) + "…" : message;
}
