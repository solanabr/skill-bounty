---
description: "Compute a live, real priority-fee recommendation for a Solana transaction from current network data - not a guessed constant."
---

You are computing a **real** priority-fee recommendation from live chain data, not suggesting a
canned number. This command was verified against `api.mainnet-beta.solana.com` - both the `jq`
pipeline and the no-`jq` fallback below were run against real `getRecentPrioritizationFees`
responses before being written here.

## Usage

```
/optimize-fees <account1,account2,...> [--percentile 0.5] [--rpc <url>]
```

- `<account1,account2,...>` - required, comma-separated pubkeys of the accounts your transaction
  **writes to** (not all accounts - fee data is scoped to writable locks). For a swap, this is
  typically the pool/vault accounts, not the user's own wallet.
- `--percentile` - optional, default `0.5` (median). Use `0.75`–`0.9` for time-sensitive
  operations, `0.5` for routine ones. See `priority-fees.md` for the reasoning.
- `--rpc` - optional, default `https://api.mainnet-beta.solana.com`.

## Step 1: Fetch recent prioritization fees for the target accounts

```bash
ACCOUNTS="$1"  # comma-separated
RPC_URL="${RPC_URL:-https://api.mainnet-beta.solana.com}"
PERCENTILE="${PERCENTILE:-0.5}"

ACCOUNTS_JSON=$(echo "$ACCOUNTS" | tr ',' '\n' | jq -R . | jq -s .)

curl -s "$RPC_URL" -X POST -H "Content-Type: application/json" -d "$(cat <<EOF
{"jsonrpc":"2.0","id":1,"method":"getRecentPrioritizationFees","params":[$ACCOUNTS_JSON]}
EOF
)" -o /tmp/fees.json
```

Verified response shape (array of `{prioritizationFee, slot}` over the last ~150 slots touching
these accounts):
```json
{"result":[{"prioritizationFee":0,"slot":427347836},{"prioritizationFee":138298,"slot":427347856},...]}
```

## Step 2: Compute the percentile

**With `jq` (preferred):**
```bash
RECOMMENDED_FEE=$(jq -r --argjson p "$PERCENTILE" \
  '[.result[].prioritizationFee] | sort | .[($p * length) | floor]' /tmp/fees.json)
SAMPLE_COUNT=$(jq -r '.result | length' /tmp/fees.json)
echo "Computed from $SAMPLE_COUNT recent slots: ${RECOMMENDED_FEE} microLamports/CU at p${PERCENTILE}"
```

**Without `jq` (fallback, grep/sort/awk only):**
```bash
grep -o '"prioritizationFee":[0-9]*' /tmp/fees.json | cut -d: -f2 | sort -n > /tmp/fees_sorted.txt
RECOMMENDED_FEE=$(awk -v p="$PERCENTILE" '{a[NR]=$1} END{idx=int(NR*p); if(idx>=NR) idx=NR-1; print a[idx+1]}' /tmp/fees_sorted.txt)
echo "Computed: ${RECOMMENDED_FEE} microLamports/CU at p${PERCENTILE}"
```

## Step 3: Apply a ceiling and present the result

```bash
MAX_FEE="${MAX_PRIORITY_FEE_MICROLAMPORTS:-50000}"  # ask the user for their actual ceiling
FINAL_FEE=$(( RECOMMENDED_FEE < MAX_FEE ? RECOMMENDED_FEE : MAX_FEE ))
echo "Recommended compute-unit price: ${FINAL_FEE} microLamports (raw estimate: ${RECOMMENDED_FEE}, ceiling: ${MAX_FEE})"
```

Always ask the user what ceiling they want if `MAX_PRIORITY_FEE_MICROLAMPORTS` isn't already
established for this project - don't silently invent one. See
`priority-fees.md#setting-a-ceiling`.

## Step 4: Give a ready-to-paste snippet

```ts
import { ComputeBudgetProgram } from "@solana/web3.js";

const priceIx = ComputeBudgetProgram.setComputeUnitPrice({ microLamports: FINAL_FEE });
```

Remind the user this number reflects *this moment's* market - re-run before sending if meaningful
time has passed, and re-run per-retry with escalation if implementing a resend loop (see
`priority-fees.md#escalating-on-retry`).
