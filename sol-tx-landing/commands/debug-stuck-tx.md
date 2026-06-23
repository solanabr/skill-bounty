---
description: "Live-diagnose a Solana transaction signature: check its actual on-chain status, whether it landed, failed, or was never seen, and how close to blockhash expiry it is."
---

You are diagnosing a Solana transaction signature against **live chain state**, not guessing from
symptoms. This command runs real `curl` calls against a public RPC endpoint. RPC JSON shapes below
were verified directly against `api.mainnet-beta.solana.com`.

## Usage

```
/debug-stuck-tx <signature> [--rpc <url>] [--last-valid-block-height <n>]
```

- `<signature>` - required, the base58 transaction signature to check
- `--rpc <url>` - optional, default `https://api.mainnet-beta.solana.com` (public, rate-limited - prefer a real RPC provider URL if the user has one configured in their project's env)
- `--last-valid-block-height <n>` - optional. If the caller has the original
  `lastValidBlockHeight` from when the transaction was built, pass it so expiry can be determined
  definitively. Without it, expiry is inferred approximately.

## Step 1: Check signature status

```bash
SIGNATURE="$1"
RPC_URL="${RPC_URL:-https://api.mainnet-beta.solana.com}"

curl -s "$RPC_URL" -X POST -H "Content-Type: application/json" -d "$(cat <<EOF
{"jsonrpc":"2.0","id":1,"method":"getSignatureStatuses","params":[["$SIGNATURE"],{"searchTransactionHistory":true}]}
EOF
)" | tee /tmp/sig_status.json
```

Expected shape when the signature **is found**:
```json
{"result":{"context":{"slot":427348031},"value":[{"confirmationStatus":"finalized","confirmations":null,"err":null,"slot":427347928,"status":{"Ok":null}}]}}
```
A program error looks like `"err":{"InstructionError":[0,{"Custom":1}]}` with `status` reflecting
the same - decode this as a **program-level failure**, not a landing issue, and stop here.

Expected shape when the signature **is not found**:
```json
{"result":{"context":{"slot":427348031},"value":[null]}}
```
This is **ambiguous**, not a confirmed failure - public RPC nodes only retain recent signature
history. It means one of: never broadcast, dropped before reaching a leader, or simply too old for
this node's retention window. Say this explicitly when reporting the result.

## Step 2: Check current block height (for expiry context)

```bash
CURRENT_HEIGHT=$(curl -s "$RPC_URL" -X POST -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"getBlockHeight"}' | jq -r '.result')
echo "Current block height: $CURRENT_HEIGHT"
```

If `--last-valid-block-height` was provided:
```bash
if [ -n "$LAST_VALID_BLOCK_HEIGHT" ]; then
  if [ "$CURRENT_HEIGHT" -gt "$LAST_VALID_BLOCK_HEIGHT" ]; then
    echo "Blockhash has EXPIRED ($((CURRENT_HEIGHT - LAST_VALID_BLOCK_HEIGHT)) blocks past validity). This transaction can never land - it must be rebuilt with a fresh blockhash."
  else
    echo "Blockhash still valid for $((LAST_VALID_BLOCK_HEIGHT - CURRENT_HEIGHT)) more blocks."
  fi
fi
```

## Step 3: Report diagnosis

Combine the two checks into one of these outcomes and state your confidence explicitly:

| Signature status | Blockhash expiry | Diagnosis |
|---|---|---|
| Found, `err: null` | n/a | **Landed successfully.** If the client reported this as failed, the bug is in client-side confirmation polling - see `retry-confirmation.md`. |
| Found, `err` set | n/a | **Landed but the program rejected it.** Decode the `err`/`Custom` code - this is a program-logic issue, not a transaction-landing issue. |
| Not found | expired | **Dead.** Rebuild with a fresh blockhash and re-priced fee - recommend running `/optimize-fees` before resending blind. |
| Not found | still valid or unknown | **Ambiguous, possibly still in flight.** Recommend resending the *same* signed transaction to multiple RPC endpoints (safe - duplicates are no-ops) rather than rebuilding yet. |

Never report "not found + unknown expiry" as a definitive failure - say what you actually know.
