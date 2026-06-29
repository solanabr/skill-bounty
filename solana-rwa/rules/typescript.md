---
globs:
  - "**/*.ts"
  - "**/*.tsx"
exclude:
  - "**/node_modules/**"
  - "**/dist/**"
---

# TypeScript Standards for RWA Snapshots & Distributions

Applies to snapshot, distribution, Merkle, and receipt tooling.

## Money correctness
- **All token amounts are `bigint` in base units.** Never `number`, never floats — convert to display only at the edge. Floating-point share math drifts and loses funds.
- **Integer pro-rata**: `(balance * pool) / totalHeld` (floor), then assign the remainder deterministically; **assert `Σ payouts == pool`** before sending anything.
- Match each token's real **decimals**; don't assume 6 or 9.

## Token program correctness
- Pass the **correct token program id** everywhere (`TOKEN_2022_PROGRAM_ID` vs `TOKEN_PROGRAM_ID`). The wrong one silently derives wrong ATAs / finds no accounts.
- Derive PDA-owned ATAs with `allowOwnerOffCurve: true`.
- **Hooked Token-2022 transfers** must use `createTransferCheckedWithTransferHookInstruction` (resolves extra metas); plain `transferChecked` aborts.
- Create recipient ATAs with `createAssociatedTokenAccountIdempotentInstruction` (safe to re-run).

## Safety & idempotency
- **Pin the slot** on reads (`commitment: "finalized"`, capture `context.slot`); sort deterministically; `sha256` snapshot/tree files.
- Distribution loops are **resumable**: track `(snapshotHash, recipient)` completion; mark done **only after confirmation**, never on a sent-but-unconfirmed signature.
- **Simulate** before sending; assert treasury balance ≥ required total up front; set a priority fee.
- **Two-strike rule**: a batch failing twice → STOP, surface the error + proposed fix. Never loop a fund-moving script blindly.

## Data hygiene
- **Never** write holder/manifest data into the repo or third-party services — it's cap-table-sensitive (`.gitignore` blocks `*.snapshot.json`, `*.merkle.json`, `artifacts/`).
- Keep secrets/keypairs out of source; load from env/files that are git-ignored.

## Style
- Strict TypeScript (`strict: true`); no `any` for on-chain data — type decoded accounts.
- Prefer pure functions for snapshot math / tree building so they're unit-testable without RPC.
