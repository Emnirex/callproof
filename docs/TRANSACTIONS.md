# On-chain proof (Stellar testnet)

Contract: [`CCJ7GUKPOS5OZ4HPWWTJNP54LFFTBC5BLTPU5JNDFXXWBS6E4QA6JF5R`](https://stellar.expert/explorer/testnet/contract/CCJ7GUKPOS5OZ4HPWWTJNP54LFFTBC5BLTPU5JNDFXXWBS6E4QA6JF5R)
Deployed Dec 14, 2026, after submissions opened. Deploy tx: https://stellar.expert/explorer/testnet/tx/46d3799370d6ca40e9cebc3d0306380d21bd7f98c5a6df9f0ea2ee6cc3790d5e
Oracle: Reflector [`CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63`](https://stellar.expert/explorer/testnet/contract/CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63)

## open_call (seeded demo calls, Dec 14, 2026)

| Call | Caller (demo) | Tx |
| --- | --- | --- |
| #1 ETH short 5m | alpha | https://stellar.expert/explorer/testnet/tx/15a1e7a0b44d668fa785e9f421441fd8c1cc5e63b4b29bb861ef2f43f34b5a18 |
| #2 SOL long 15m | alpha | https://stellar.expert/explorer/testnet/tx/487eabda50cb65caa11d0da8144c328e4128d1dbc0ca5ac82fbbe5f5b573ed89 |
| #3 XLM long 1h | alpha | https://stellar.expert/explorer/testnet/tx/ebc96b6fb6ecca661bd0677626e3ff3941de8d14c950490a7375db34bd187226 |
| #4 BTC short 5m | beta | https://stellar.expert/explorer/testnet/tx/ecafdd39c4ddfbd7692ae79d10460fd619be7c052ac6c63fb08f7acc54d81531 |
| #5 ETH long 5m | beta | https://stellar.expert/explorer/testnet/tx/6d6f3cbbd3ff6a5f577cc0738989220beb65d4f4d6e10b4282eb398c033fbdde |
| #6 XRP long 15m | beta | https://stellar.expert/explorer/testnet/tx/28935b4257f82b675dac991a80f1bc2bc59ac94064d5502b37e124bdfc338477 |
| #7 LINK short 4h | beta | https://stellar.expert/explorer/testnet/tx/8bf7ecd15f48d36975e1d72dfe752778856954a032218658034545bb5309ba3c |
| #8 BTC long 10m | gamma | https://stellar.expert/explorer/testnet/tx/5e3390aaf9b3118ab6d00426f56f3fcc3d91d9d9ec7886a95d89cbfb6e1c09bf |
| #9 SOL short 5m | gamma | https://stellar.expert/explorer/testnet/tx/1124d43d76a9fe08f4c07f1340a20db59bb82961ea7ae647ff13cc523f8410d6 |
| #10 XLM short 15m | gamma | https://stellar.expert/explorer/testnet/tx/a4829c1a6747220bfbc9e2a0a4b1c2bd91917afaa2c2790c7ff01444115fac38 |
| #11 ADA long 1h | gamma | https://stellar.expert/explorer/testnet/tx/b2bbbeceb9b44237be148d9ef2b46ee6f6b177e41d697e4fab1c889b5469af55 |

## settle (keeper script, permissionless)

| Call | Result | Tx |
| --- | --- | --- |
| #1 ETH short | Lost -0.25% | https://stellar.expert/explorer/testnet/tx/d98602f505640bc49a3b171a7c063b85a3a00e6e97fe0bfbed9f044fe3cfd560 |
| #4 BTC short | Lost -0.25% | https://stellar.expert/explorer/testnet/tx/5d4580756fd82fd12510d2364da28d118aca85c7c49b579f556da86f395f270a |
| #5 ETH long | Won +0.25% | https://stellar.expert/explorer/testnet/tx/042835ca7fd60afef69e83859d122e634b6cda1de3d3207f56d3584d1c0f4d52 |
| #9 SOL short | Lost -0.26% | https://stellar.expert/explorer/testnet/tx/a15962427af1c2fb444d1cb15e5fed8ff4a9dcaf94726b2dc31faa9df963fba2 |

The other calls expire later (15 min to 4 h after posting) and can be settled by anyone with `npm run keeper` or the Settle button once the oracle publishes the exit price.
