"use client";

import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk";
import { FRIENDBOT_URL, IS_TESTNET, NETWORK_PASSPHRASE } from "./config";
import { server, type Signer } from "./stellar";

export type WalletKind = "burner" | "freighter";

export interface Wallet {
  kind: WalletKind;
  address: string;
  sign: Signer;
}

const BURNER_KEY = "callproof.burner.v1";

// ---------- burner wallet (testnet only, no install) ----------

function burnerFromSecret(secret: string): Wallet {
  const kp = Keypair.fromSecret(secret);
  return {
    kind: "burner",
    address: kp.publicKey(),
    sign: async (txXdr) => {
      const tx = TransactionBuilder.fromXDR(txXdr, NETWORK_PASSPHRASE);
      tx.sign(kp);
      return tx.toXDR();
    },
  };
}

async function accountExists(address: string): Promise<boolean> {
  try {
    await server.getAccount(address);
    return true;
  } catch {
    return false;
  }
}

async function fund(address: string): Promise<void> {
  const res = await fetch(`${FRIENDBOT_URL}?addr=${encodeURIComponent(address)}`);
  if (!res.ok && !(await accountExists(address))) throw new Error("Friendbot could not fund the burner account");
}

/** Load the saved burner or create + fund a new one. Testnet only. */
export async function connectBurner(): Promise<Wallet> {
  if (!IS_TESTNET) throw new Error("Burner wallets are only available on testnet");
  let secret = localStorage.getItem(BURNER_KEY);
  if (!secret) {
    secret = Keypair.random().secret();
    localStorage.setItem(BURNER_KEY, secret);
  }
  const w = burnerFromSecret(secret);
  if (!(await accountExists(w.address))) await fund(w.address);
  return w;
}

export function hasSavedBurner(): boolean {
  return typeof window !== "undefined" && !!localStorage.getItem(BURNER_KEY);
}

export function forgetBurner() {
  localStorage.removeItem(BURNER_KEY);
}

// ---------- Freighter ----------

export async function connectFreighter(): Promise<Wallet> {
  const api = await import("@stellar/freighter-api");
  const { isConnected } = await api.isConnected();
  if (!isConnected) throw new Error("Freighter not found. Install it from freighter.app or use the burner wallet.");
  const access = await api.requestAccess();
  if (access.error) throw new Error(access.error.message ?? "Freighter access was denied");
  const net = await api.getNetworkDetails();
  if (!net.error && net.networkPassphrase && net.networkPassphrase !== NETWORK_PASSPHRASE) {
    throw new Error("Switch Freighter to Testnet, then connect again.");
  }
  const address = access.address;
  if (IS_TESTNET && !(await accountExists(address))) await fund(address);
  return {
    kind: "freighter",
    address,
    sign: async (txXdr) => {
      const r = await api.signTransaction(txXdr, { networkPassphrase: NETWORK_PASSPHRASE, address });
      if (r.error) throw new Error(r.error.message ?? "Signing was rejected");
      return r.signedTxXdr;
    },
  };
}
