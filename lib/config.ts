/** Public, non-secret configuration. Every value can be overridden with an env var. */
export const NETWORK_PASSPHRASE =
  process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE ?? "Test SDF Network ; September 2015";
export const RPC_URL = process.env.NEXT_PUBLIC_STELLAR_RPC_URL ?? "https://soroban-testnet.stellar.org";
export const CONTRACT_ID =
  process.env.NEXT_PUBLIC_CALLPROOF_CONTRACT_ID ?? "CCJ7GUKPOS5OZ4HPWWTJNP54LFFTBC5BLTPU5JNDFXXWBS6E4QA6JF5R";
/** Reflector "External CEXs & DEXs" oracle on testnet (SEP-40). */
export const ORACLE_ID =
  process.env.NEXT_PUBLIC_REFLECTOR_ORACLE_ID ?? "CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63";
export const ORACLE_DECIMALS = 14;
export const FRIENDBOT_URL = "https://friendbot.stellar.org";
export const EXPLORER = "https://stellar.expert/explorer/testnet";
export const IS_TESTNET = NETWORK_PASSPHRASE.startsWith("Test");

/** Assets the Reflector testnet feed prices that we let people call. */
export const ASSETS = ["BTC", "ETH", "XLM", "SOL", "XRP", "LINK", "ADA", "AVAX", "DOT", "UNI", "ATOM"] as const;
export type AssetSymbol = (typeof ASSETS)[number];

export const DURATIONS: { label: string; seconds: number }[] = [
  { label: "5m", seconds: 300 },
  { label: "15m", seconds: 900 },
  { label: "1h", seconds: 3600 },
  { label: "4h", seconds: 14400 },
  { label: "12h", seconds: 43200 },
  { label: "23h", seconds: 82800 },
];
export const MAX_THESIS = 140;
