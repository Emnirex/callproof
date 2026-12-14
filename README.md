# CallProof

**Receipts, not screenshots.** Oracle-settled, tamper-proof trading calls on Stellar.

Crypto Twitter and Telegram run on trading "calls", and on PnL screenshots that anyone can crop, fake or cherry-pick. CallProof makes a trader put the call on-chain *before* the move. A Soroban contract takes the entry and exit prices from the **Reflector** oracle, anyone can settle the call after it expires, and every win and loss stays on a public track record that the caller can't edit or delete.

- **Live contract (Stellar testnet):** [`CCJ7GUKPOS5OZ4HPWWTJNP54LFFTBC5BLTPU5JNDFXXWBS6E4QA6JF5R`](https://stellar.expert/explorer/testnet/contract/CCJ7GUKPOS5OZ4HPWWTJNP54LFFTBC5BLTPU5JNDFXXWBS6E4QA6JF5R)
- **Price oracle:** Reflector "External CEXs & DEXs" testnet feed [`CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63`](https://stellar.expert/explorer/testnet/contract/CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63)
- **Try it:** open the app and click **⚡ Try instantly**. A free testnet burner wallet is created and funded for you, so no install or seed phrase is needed. Freighter is supported too.

## Who it is for

| User | Why they'd use it |
| --- | --- |
| Traders and analysts who post calls on X | A shareable, verifiable record ("62% over 40 calls, +18% edge") instead of screenshots |
| Signal groups and Telegram/Discord communities | Rank callers by real, oracle-judged results; spot the ones worth following (or fading) |
| Followers and copy-traders | Check a caller's full history, losses included, before trusting them |
| Prop-style competitions and KOL campaigns | Run trading contests that settle themselves with no spreadsheet or admin |

## How it works

1. **Call it.** Pick an asset (BTC, ETH, XLM, SOL, XRP, LINK, ADA, AVAX, DOT, UNI, ATOM), long or short, and when it gets judged (5 min to 23 h). You can add a 140-character thesis.
2. **Oracle sets the entry.** The contract checks that Reflector has a fresh price for the asset. The **official entry is the first oracle price published after the call was opened**, so you can't front-run a feed that lags the market.
3. **Anyone settles.** After expiry, anyone (the caller, a judge, the bundled keeper script) calls `settle`. The exit is the first oracle price published at or after expiry. Result in basis points: long wins if price went up, short wins if it went down, flat counts as a loss.
4. **The record is forever.** Calls can't be edited or deleted. You can't hold a long and a short on the same asset at once (no hedging to guarantee a "win"), and you can have at most 5 open calls. Wins, losses, total edge, best/worst call and streaks roll up on-chain per caller.

There is no admin key. Once deployed, nobody (us included) can change the rules or the results.

## Features

- **Soroban contract** (`contracts/callproof`): open, settle, void, per-caller stats, leaderboard and feed views, events (`opened`, `settled`), 12 unit tests with a mock oracle.
- **Reflector integration**: SEP-40 `lastprice` (freshness and asset check) and historical `price(asset, timestamp)` for entry and exit buckets, with a fallback to the next bucket if one is missing. If the oracle never publishes a price, the call is voided after 24 h and doesn't count.
- **Web app** (Next.js 16): live Reflector ticker, call form, leaderboard ranked by total edge, a live call feed with real-time unrealized PnL and countdowns, a one-click **Settle** button, and caller profile pages with a shareable proof card and a **Share on X** button.
- **Zero-friction demo**: a testnet burner wallet is created in the browser and funded by Friendbot. Freighter is also supported.
- **AI analyst verdict** (optional): on each caller page, an LLM (Groq, `openai/gpt-oss-120b`) writes a 3-sentence verdict (follow / fade / wait for more data) using **only the on-chain record**, which the server reads from the contract itself. Without a key, a deterministic rule-based verdict is shown.
- **Keeper script**: `npm run keeper` settles every expired call. It needs no setup and funds a throwaway testnet key on its own.

## How it uses Stellar

| Piece | Stellar feature |
| --- | --- |
| Call storage, settlement, stats | Soroban smart contract (Rust, soroban-sdk 30.0.0, Protocol 30) with a constructor and no admin |
| Prices | Cross-contract calls to the Reflector SEP-40 oracle (`lastprice`, `price`, `resolution`) |
| Auth | `require_auth` on the caller. Signed by a browser burner keypair or Freighter |
| Reads | RPC `simulateTransaction`, so no wallet is needed to browse |
| Events | `#[contractevent]` `opened` and `settled` for indexers and bots |
| Onboarding | Friendbot-funded burner accounts on testnet |

## Verify on-chain

- Contract: https://stellar.expert/explorer/testnet/contract/CCJ7GUKPOS5OZ4HPWWTJNP54LFFTBC5BLTPU5JNDFXXWBS6E4QA6JF5R
- Example `open_call` transactions (seeded demo calls):
  - https://stellar.expert/explorer/testnet/tx/15a1e7a0b44d668fa785e9f421441fd8c1cc5e63b4b29bb861ef2f43f34b5a18
  - https://stellar.expert/explorer/testnet/tx/487eabda50cb65caa11d0da8144c328e4128d1dbc0ca5ac82fbbe5f5b573ed89
  - https://stellar.expert/explorer/testnet/tx/ebc96b6fb6ecca661bd0677626e3ff3941de8d14c950490a7375db34bd187226
- Settlement transactions are listed in [`docs/TRANSACTIONS.md`](docs/TRANSACTIONS.md).

Read the contract from the CLI with no keys:

```bash
stellar contract invoke --id CCJ7GUKPOS5OZ4HPWWTJNP54LFFTBC5BLTPU5JNDFXXWBS6E4QA6JF5R --network testnet --source <any-funded-testnet-identity> --send=no -- recent_calls --limit 5
```

## How to run

Requirements: **Node 22.12+**. Rust and the Stellar CLI are only needed if you want to rebuild or redeploy the contract.

```bash
git clone https://github.com/Emnirex/callproof.git
cd callproof
npm install
npm run dev
```

Open http://localhost:3000 and click **⚡ Try instantly**. The one command that starts the demo is `npm run dev` (or `npm run build && npm start` for production).

It works with **no environment variables**: it talks to the deployed testnet contract and public RPC. Optional variables (see `.env.example`):

| Variable | Where | Purpose |
| --- | --- | --- |
| `GROQ_API_KEY` | server only, secret | Turns on the AI analyst verdict. Without it, the rule-based verdict is shown |
| `GROQ_MODEL` | server | Defaults to `openai/gpt-oss-120b` |
| `NEXT_PUBLIC_CALLPROOF_CONTRACT_ID` | public | Use your own deployment |
| `NEXT_PUBLIC_STELLAR_RPC_URL` | public | Defaults to `https://soroban-testnet.stellar.org` |
| `NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE` | public | Defaults to testnet |
| `NEXT_PUBLIC_REFLECTOR_ORACLE_ID` | public | Defaults to the Reflector testnet CEX/DEX feed |
| `KEEPER_SECRET` | keeper script only | Optional; a funded testnet key is generated if unset |

### Settle expired calls

```bash
npm run keeper
```

### Contract: test, build, deploy

```bash
cd contracts
cargo test                      # 12 tests, mock oracle
stellar contract build          # -> target/wasm32v1-none/release/callproof.wasm
stellar keys generate me --network testnet --fund
stellar contract deploy --wasm target/wasm32v1-none/release/callproof.wasm \
  --source me --network testnet -- \
  --oracle CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63 \
  --min_duration 300 --max_duration 82800 --max_staleness 900 --void_after 86400 --max_open 5
```

Then set `NEXT_PUBLIC_CALLPROOF_CONTRACT_ID` to the new ID. `scripts/seed-demo.sh` posts demo calls from three throwaway identities.

## Contract API

| Function | Who | What |
| --- | --- | --- |
| `open_call(caller, asset, direction, duration, thesis) -> u64` | caller (auth) | Opens a call. Checks the duration, thesis length, oracle freshness, the no-hedge rule and the open limit |
| `settle(id) -> Call` | anyone | Settles against oracle entry and exit buckets, or voids if the oracle never published |
| `get_call(id)`, `recent_calls(limit)`, `calls_of(caller, limit)` | view | Calls, newest first (max 50) |
| `stats(caller)`, `board(limit)`, `call_count()`, `config()` | view | Track records and config |

Errors are typed (`#[contracterror]`): `BadDuration`, `ThesisTooLong`, `UnknownAsset`, `StalePrice`, `AlreadyOpenOnAsset`, `TooManyOpen`, `NotExpired`, `PriceNotReady`, and others. The UI shows each as a plain-English message.

## Project layout

```
contracts/callproof/   Soroban contract (lib.rs, types.rs, oracle.rs client, test.rs)
app/                   Next.js routes: /, /caller/[address], /api/verdict
components/            UI (Dashboard, CallForm, Leaderboard, CallFeed, CallCard, CallerProfile)
lib/                   Stellar client (reads, invoke, decoding), wallets, formatting, ranking, verdict
scripts/               keeper.mjs (settle expired calls), seed-demo.sh (demo data)
```

## Honest status: what's done and what isn't

**Done and working**
- Contract deployed on testnet, reading the live Reflector feed. Calls opened and settled on-chain.
- Web app: browsing (no wallet), burner wallet, posting calls, settling, leaderboard, caller pages, AI or rule-based verdict, Share on X.
- `cargo test` (12 passing), `npm run build` clean.

**Limitations / not done**
- **Testnet only.** No real funds. The Reflector testnet feed is used; on mainnet the same code would point at Reflector's mainnet oracle.
- **Freighter** is wired up with the official `@stellar/freighter-api`, but the end-to-end tests were done with the burner wallet. Freighter must be set to Testnet.
- **Settlement isn't automatic.** Someone has to call `settle` (the UI button or `npm run keeper`). A hosted keeper or Reflector subscription triggers would be the next step.
- **Oracle history is about 24 h**, so calls are capped at 23 h and must be settled within about a day of expiry or they are voided.
- **Leaderboard** returns the first 50 callers by join order, and ranking is done in the UI. Pagination or an indexer would be needed at scale.
- Asset list is limited to what the Reflector testnet feed prices.
- Nothing here is financial advice.

## Roadmap

- Mainnet deploy on Reflector mainnet feeds (and RedStone as a second source)
- Telegram/X bot that posts calls and auto-settles them for a community
- Optional stake-on-your-call mode (USDC escrow, paid out on a win)
- Passkey smart accounts (Smart Account Kit) for seedless mobile onboarding

## License

MIT
