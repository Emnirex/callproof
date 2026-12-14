# AGENTS.md

How to run and verify CallProof (for judges and coding agents).

- Install and start: `npm install && npm run dev`, then open http://localhost:3000. No env vars needed.
- Production build check: `npm run build`
- Type check: `npm run lint`
- Contract tests: `cd contracts && cargo test` (needs Rust + the `wasm32v1-none` target only for building wasm)
- Settle expired calls on testnet: `npm run keeper`
- Deployed contract (testnet): `CCJ7GUKPOS5OZ4HPWWTJNP54LFFTBC5BLTPU5JNDFXXWBS6E4QA6JF5R`
- Oracle: Reflector testnet `CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63`
- Secrets: never commit `.env*`. The only secret is the optional `GROQ_API_KEY` (server-side).
