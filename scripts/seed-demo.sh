#!/usr/bin/env bash
# Seeds demo calls on testnet from three throwaway identities.
# Usage: CONTRACT_ID=C... ./scripts/seed-demo.sh
# Needs the Stellar CLI. Testnet only.
set -euo pipefail
C="${CONTRACT_ID:?set CONTRACT_ID}"
NET="${NETWORK:-testnet}"

for k in cp-alpha cp-beta cp-gamma; do
  stellar keys address "$k" >/dev/null 2>&1 || stellar keys generate "$k" --network "$NET" --fund
done

call() { # identity asset direction duration thesis
  stellar contract invoke --id "$C" --source "$1" --network "$NET" -- \
    open_call --caller "$1" --asset "$2" --direction "\"$3\"" --duration "$4" --thesis "$5" 2>&1 | grep -E "stellar.expert|^[0-9]+$" || true
}

call cp-alpha ETH Short 300   "ETH rejected the daily open, fading the bounce"
call cp-alpha SOL Long  900   "SOL holding the 4h EMA, bids stacked below"
call cp-alpha XLM Long  3600  "XLM payments volume at highs, spot leading perps"
call cp-beta  BTC Short 300   "Funding overheated, expecting a quick flush"
call cp-beta  ETH Long  300   "ETH/BTC bottoming, scalp long"
call cp-beta  XRP Long  900   "XRP breaking the weekly downtrend"
call cp-beta  LINK Short 14400 "LINK lagging majors, weak hands still in"
call cp-gamma BTC Long  600   "Range low tapped twice, long the third test"
call cp-gamma SOL Short 300   "SOL failed to reclaim the level, short the retest"
call cp-gamma XLM Short 900   "XLM extended after the pump, mean reversion"
call cp-gamma ADA Long  3600  "ADA compressing, breakout above the range"
