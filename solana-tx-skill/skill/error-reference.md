# Error Reference: String → Cause → Fix

A fast lookup for the errors you actually see in send results, simulation, and logs. Each row gives the **category** (transient = rebuild/retry; deterministic = stop and fix; config = change the transaction shape), the cause, and the fix. This is the human-readable form of the classifier in the runnable `tx-doctor` tool (`examples/reliable-send`).

## Send / RPC errors

| Error contains… | Category | Cause | Fix → |
|-----------------|----------|-------|-------|
| `BlockhashNotFound` | transient | Blockhash already stale at send | Rebuild with a fresh blockhash; build+send faster → [sending-and-confirming.md](sending-and-confirming.md) |
| `Blockhash not found` after a wait | transient | Expired before landing | Rebuild + raise fee; or Jito on hot accounts → [sending-and-confirming.md](sending-and-confirming.md) |
| `SendTransactionPreflightFailure` | deterministic | A program/account check failed in preflight | Decode the inner error; fix inputs; STOP → [simulation.md](simulation.md) |
| `Transaction simulation failed` | deterministic | Same, surfaced by simulation | Read `logs`; fix; don't broadcast → [simulation.md](simulation.md) |
| `encoded transaction too large` / `> 1232 bytes` | config | Too many accounts/instructions | v0 tx + Address Lookup Table → [versioned-tx-luts.md](versioned-tx-luts.md) |
| `429` / `rate limit` | transient | RPC throttling | Backoff + multi-RPC failover → [sending-and-confirming.md](sending-and-confirming.md) |
| `ECONNRESET` / `fetch failed` / `timeout` | transient | Transport | Retry send; add redundancy |

## Execution errors (`err` field / `InstructionError`)

| Shape | Category | Cause | Fix → |
|-------|----------|-------|-------|
| `{ InstructionError: [i, "ComputeBudgetExceeded"] }` | config | CU limit too low | Estimate from sim × 1.1 → [compute-budget.md](compute-budget.md) |
| `{ InstructionError: [i, { Custom: n }] }` | deterministic | Program returned custom code `n` | Decode `n` against the IDL (see below) → [simulation.md](simulation.md) |
| `{ InstructionError: [i, "ProgramFailedToComplete"] }` | deterministic | Panic / unhandled error in program | Inspect logs; fix program/inputs |
| `InsufficientFundsForRent` | deterministic | Account left below rent-exempt minimum | Fund/resize the account |
| `{ InstructionError: [i, "PrivilegeEscalation"] }` | deterministic | Missing signer/writable flag on an account | Fix account metas in the instruction |
| `AccountInUse` / write-lock contention | transient | Hot account | Higher account-scoped fee or Jito → [jito-bundles.md](jito-bundles.md) |
| `AlreadyProcessed` | n/a | The tx already landed | Treat as success; stop retrying |

## Decoding a `Custom` error code

- **Anchor programs**: user error codes start at **6000**. `enum_index = code − 6000`. Read the program's IDL `errors` array (or `target/idl/*.json`) at that index for the name and message. Framework/constraint errors live in the 2000–4999 range (see Anchor's error code list).
- **Native / Pinocchio programs**: the code maps to the program's own error enum — read its source or error definitions.
- The code is often shown as **hex** (e.g. `0x1771` = 6001). Convert before mapping.

## Confirmation states (not errors, but decisions)

| `confirmationStatus` | Meaning | Action |
|----------------------|---------|--------|
| `null` (after sending) | Not seen yet / dropped | Keep re-sending same tx within window; check expiry |
| `processed` | Saw it, not safe | Not landed — do not treat as success |
| `confirmed` | Supermajority voted | Safe for most UX |
| `finalized` | Rooted, irreversible | Use for high-value/irreversible flows |

## Quick triage

1. Is there an `err`? → deterministic/config (decode, fix, stop) unless it's `ComputeBudgetExceeded` (config) or a contention lock (transient).
2. No `err`, no confirmation, signature exists? → almost always **expiry/under-bid** → rebuild, raise fee, re-send. → [checklist.md](checklist.md)
3. Send threw before a signature? → read the message against the table above.

For an automated read of any of this, pipe the signature through `tx-doctor`:
`npx tsx bin/tx-doctor.ts <signature> --rpc <url>` (see `examples/reliable-send`).
