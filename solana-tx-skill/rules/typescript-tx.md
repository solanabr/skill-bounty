---
globs:
  - "**/*.{ts,tsx}"
exclude:
  - "**/node_modules/**"
  - "**/dist/**"
  - "**/*.d.ts"
---

# TypeScript Rules for Solana Transaction Sending

Apply these whenever code builds or sends a Solana transaction.

## Compute budget
- NEVER hardcode a CU limit (no `units: 200_000`, no `1_400_000` "to be safe"). Derive it from a simulation estimate × ~1.1, floored at 1000.
- ALWAYS set both `getSetComputeUnitLimitInstruction` and `getSetComputeUnitPriceInstruction`; prepend them before program instructions.
- `microLamports` is micro-lamports per CU. Don't confuse it with lamports.

## Priority fees
- Estimate the CU price from an account-scoped oracle (Helius `getPriorityFeeEstimate` or native `getRecentPrioritizationFees` over writable accounts). No global averages for contested accounts.
- ALWAYS clamp the fee with a hard ceiling. No unbounded / `unsafeMax` bids in automated paths.

## Lifetime & sending
- Capture `lastValidBlockHeight` with the blockhash. Bound confirmation by it.
- Retry = re-send the SAME signed bytes within the window. Rebuild (new blockhash, re-sign) ONLY after expiry.
- If you run a manual re-send loop, set `maxRetries: 0n` on the RPC call.
- `skipPreflight: true` is allowed ONLY if the transaction was simulated first.
- Confirm at `confirmed` or `finalized`. NEVER treat `processed` as landed.

## Control flow
- Distinguish transient (blockhash expired, network) from deterministic (program/account error). Retry the former; STOP on the latter and surface `err` + `logs`.
- Two-strike rule: same failure twice → stop and diagnose.

## Versioning
- Use `version: 0` for new transactions. Use ALTs for account-heavy txs; keep under 1,232 bytes.

## Types
- No `any`. Type RPC responses and instruction inputs.
- Prefer `@solana/kit`; use `@solana/web3.js` v1 only in existing v1 codebases.
