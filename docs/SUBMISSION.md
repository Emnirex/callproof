# DoraHacks submission: CallProof

**Project name:** CallProof

**Tagline:** Receipts, not screenshots. Trading calls on Stellar, settled by the Reflector oracle, that can't be edited, deleted or faked.

**Track / theme:** Open (DeFi tooling for traders: Oracles + Soroban)

**GitHub:** https://github.com/Emnirex/callproof
**Live demo:** <VERCEL_URL>
**Contract (Stellar testnet):** CCJ7GUKPOS5OZ4HPWWTJNP54LFFTBC5BLTPU5JNDFXXWBS6E4QA6JF5R
**Oracle used:** Reflector testnet (External CEXs & DEXs) CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63

## Description

Crypto runs on trading calls and PnL screenshots, and screenshots lie. Traders crop out the losers, post only the winners, or fake them outright. Followers have no way to check who is actually good.

CallProof puts the call on-chain *before* the move. A trader picks an asset, long or short, and a time when the call gets judged (5 minutes to 23 hours), plus an optional thesis. A Soroban contract records it. The entry price is the first Reflector oracle price published after the call is opened, so nobody can front-run a lagging feed. After expiry anyone can settle the call, and the contract reads Reflector's recorded price for that window. Wins, losses, total edge, best and worst calls and streaks go into a public track record that the caller can't edit or delete. You can't hold both sides of the same asset at once, so you can't hedge your way to a "win". There is no admin key, so nobody can change results.

On top of that, the web app gives you:
- a live leaderboard ranked by real, oracle-judged edge
- a live feed of open calls with real-time PnL and countdowns, plus a one-click Settle button
- a caller profile page with a shareable proof card and Share on X
- an AI analyst verdict (follow, fade or wait for more data) written only from the on-chain record, which the server reads straight from the contract
- an instant testnet burner wallet, so judges can post a call in one click with no install. Freighter is also supported.
- a keeper script (npm run keeper) that settles every expired call

**Who it's for:** traders and analysts who post calls on X, Telegram and Discord signal groups that want to rank callers fairly, followers checking who to trust, and communities running trading contests that settle themselves.

**What's new for Stellar:** an on-chain, oracle-settled reputation layer for traders. It uses Reflector's historical price API so that both entry and exit are oracle prices taken at fixed points in time, and it adds anti-gaming rules (no hedging, no deletes, entry taken after the call, void on missing data) in a small, auditable contract.

## How it uses Stellar
- Soroban contract in Rust (soroban-sdk 30.0.0, Protocol 30): constructor, no admin, typed errors, `#[contractevent]` events, TTL management, 12 unit tests with a mock oracle
- Cross-contract calls to the Reflector SEP-40 oracle (`lastprice`, historical `price`, `resolution`)
- `require_auth` for callers. Settlement is permissionless.
- Stellar RPC simulation for wallet-free reads, `@stellar/stellar-sdk` 17 for transactions, `@stellar/freighter-api` for Freighter
- Friendbot-funded burner accounts for zero-friction onboarding

## Tech stack
Rust, Soroban (soroban-sdk 30), Stellar CLI 30.0.1, Reflector oracle, Next.js 16, React 19, TypeScript, @stellar/stellar-sdk 17, @stellar/freighter-api 6, Groq (openai/gpt-oss-120b) for the optional AI verdict, Vercel

## Honest status
Testnet only. Calls are settled when someone triggers them (the UI button or the keeper script), not automatically. Oracle history is about 24 hours, so calls are capped at 23 hours. Freighter is integrated, but end-to-end testing was done with the burner wallet. Full details are in the README.

## How to run
```
git clone https://github.com/Emnirex/callproof.git
cd callproof
npm install
npm run dev
```
No env vars required. Optional: GROQ_API_KEY for the AI verdict.
