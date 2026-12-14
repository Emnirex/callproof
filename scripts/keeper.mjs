#!/usr/bin/env node
// CallProof keeper: settles every expired open call against the Reflector oracle.
// Anyone can run it. Usage: npm run keeper  (optional env: KEEPER_SECRET, NEXT_PUBLIC_CALLPROOF_CONTRACT_ID)
import { BASE_FEE, Contract, Keypair, TransactionBuilder, nativeToScVal, rpc, scValToNative, Account } from "@stellar/stellar-sdk";

const RPC_URL = process.env.NEXT_PUBLIC_STELLAR_RPC_URL ?? "https://soroban-testnet.stellar.org";
const PASSPHRASE = process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE ?? "Test SDF Network ; September 2015";
const CONTRACT_ID = process.env.NEXT_PUBLIC_CALLPROOF_CONTRACT_ID ?? "CCJ7GUKPOS5OZ4HPWWTJNP54LFFTBC5BLTPU5JNDFXXWBS6E4QA6JF5R";

const server = new rpc.Server(RPC_URL);
const contract = new Contract(CONTRACT_ID);

async function keeperKey() {
  if (process.env.KEEPER_SECRET) return Keypair.fromSecret(process.env.KEEPER_SECRET);
  const kp = Keypair.random();
  const r = await fetch(`https://friendbot.stellar.org?addr=${kp.publicKey()}`);
  if (!r.ok) throw new Error("friendbot failed");
  console.log(`Using fresh testnet keeper ${kp.publicKey()}`);
  return kp;
}

async function recentCalls() {
  const src = new Account(Keypair.random().publicKey(), "0");
  const tx = new TransactionBuilder(src, { fee: BASE_FEE, networkPassphrase: PASSPHRASE })
    .addOperation(contract.call("recent_calls", nativeToScVal(50, { type: "u32" })))
    .setTimeout(30)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) throw new Error(sim.error);
  return scValToNative(sim.result.retval);
}

const now = Math.floor(Date.now() / 1000);
const due = (await recentCalls()).filter((c) => c.status[0] === "Open" && Number(c.expiry) <= now);
if (!due.length) {
  console.log("Nothing to settle.");
  process.exit(0);
}
const kp = await keeperKey();
for (const c of due) {
  try {
    const account = await server.getAccount(kp.publicKey());
    const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: PASSPHRASE })
      .addOperation(contract.call("settle", nativeToScVal(Number(c.id), { type: "u64" })))
      .setTimeout(60)
      .build();
    const prepared = await server.prepareTransaction(tx);
    prepared.sign(kp);
    const sent = await server.sendTransaction(prepared);
    const res = await server.pollTransaction(sent.hash, { attempts: 30 });
    const out = res.returnValue ? scValToNative(res.returnValue) : null;
    console.log(`#${c.id} ${c.asset} ${c.direction[0]} -> ${out?.status?.[0] ?? res.status} ${out ? (Number(out.pnl_bps) / 100).toFixed(2) + "%" : ""}  tx ${sent.hash}`);
  } catch (e) {
    const m = String(e?.message ?? e).match(/Error\(Contract, #(\d+)\)/);
    console.log(`#${c.id} skipped: ${m ? (m[1] === "11" ? "oracle price not published yet" : "contract error #" + m[1]) : String(e).slice(0, 120)}`);
  }
}
