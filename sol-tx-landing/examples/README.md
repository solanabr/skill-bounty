# Demo: land-a-transaction.ts

A runnable demo of this skill's "Default recipe" against devnet, comparing a naive send (no
CU/fee sizing, fixed-timeout confirmation) against the optimized path (simulate → size CU from
real usage → live fee estimate → fresh blockhash → confirmation bounded by
`lastValidBlockHeight`).

## Run

```bash
npm install
npm run demo
```

Uses throwaway keypairs and 1000-lamport transfers - safe to run repeatedly, no real funds.

## Devnet faucet note

The script auto-requests a devnet airdrop for a fresh keypair, with retry/backoff. The **public
devnet faucet is commonly IP-rate-limited** (`429 Too Many Requests`) - this is a real, frequent
annoyance independent of this script, not a bug. If you hit it:

1. Get devnet SOL manually at https://faucet.solana.com, or
2. Set `PAYER_SECRET_KEY` to an already-funded keypair's secret key as a JSON array:
   ```bash
   PAYER_SECRET_KEY="[12,34,...]" npm run demo
   ```

## What was verified before shipping this

- The simulate (`simulateTransaction`) and live-fee (`getRecentPrioritizationFees`) calls were run
  directly against devnet and confirmed to return correctly-shaped, non-crashing results even with
  a zero-balance keypair (`AccountNotFound`, as expected, not a thrown error from this code).
- The naive path's anti-pattern (fixed `setTimeout` + single status check) and the optimized
  path's `confirmTransaction({ signature, blockhash, lastValidBlockHeight })` call use the exact
  same RPC methods already verified live against mainnet for `commands/debug-stuck-tx.md`.
- The airdrop retry/backoff path was verified to fail gracefully (clear, actionable error message)
  rather than crash, when the public faucet was rate-limited during testing.

The one thing **not** verified end-to-end at the time of writing is a full successful funded
send-and-confirm round trip, purely because the public devnet faucet was exhausted for the testing
IP that day. Run it yourself with a funded `PAYER_SECRET_KEY` to see the full comparison.
