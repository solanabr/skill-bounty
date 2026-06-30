# Verdict Schema + Hash-Chained Ledger

The trust spine. A decision is recorded **before** the agent acts; entries are append-only and each
commits to the previous entry's hash, so altering any past entry breaks verification downstream.

Reference implementation: [`src/canonical.ts`](../src/canonical.ts), [`src/ledger.ts`](../src/ledger.ts).
Runnable proof: [`examples/verify-and-tamper/run.ts`](../examples/verify-and-tamper/run.ts) (`npm run verify-chain`).

## 1. The verdict (decision) schema

Record what the agent decided, how strongly, on what evidence, and why:

```ts
interface Decision {
  agentId: string;            // who decided
  marketRef: string;          // what — a Jupiter Predict market/event id, or any opaque reference
  question: string;           // the question the conviction answers
  side: "yes" | "no";         // the side taken
  conviction: number;         // probability that `side` is correct, in [0,1]
  inputs: Record<string, unknown>; // the evidence used (serialized canonically)
  rationale: string;          // why
  decidedAt: string;          // RFC3339 timestamp
  supersedes?: number;        // optional: index of an earlier entry this reversal corrects
}
```

`conviction` is validated to `[0,1]` at append time — an out-of-range probability is a programming
error, not a silent NaN. Record `inputs` including **the market-implied probability the agent observed**
at decision time; calibration needs the benchmark the agent actually saw, not one reconstructed later.

## 2. Canonical (deterministic) JSON — why not `JSON.stringify`

Two semantically identical decisions must serialize to identical bytes so they hash identically across
machines and time. `JSON.stringify` does **not** guarantee key order and emits `NaN`/`Infinity` as
`null`. The canonical serializer (`src/canonical.ts`):
- sorts object keys recursively (UTF-16 order)
- preserves array order (order is meaningful)
- **rejects** non-finite numbers and `undefined`/functions/symbols rather than corrupting silently

```ts
canonicalize({ b: 1, a: 2 }) === canonicalize({ a: 2, b: 1 }); // true
canonicalize({ x: NaN }); // throws — no silent corruption
```

## 3. The hash chain

Each entry: `{ index, prevHash, decision, hash }` where
`hash = sha256(canonicalize({ index, prevHash, decision }))` and `prevHash` is the previous entry's
`hash` (genesis = 64 zeros).

```ts
const chain: LedgerEntry[] = [];
chain.push(appendDecision(chain, decision)); // index 0, prevHash = GENESIS
chain.push(appendDecision(chain, next));     // index 1, prevHash = chain[0].hash
```

`appendDecision` is pure — it returns a new entry and does not mutate the array.

## 4. Verification and tamper-evidence

`verifyChain(chain)` returns `{ ok, brokenAt, reason }` and detects **two** classes of tampering:

| Attack | Detected because |
|--------|------------------|
| Edit a past decision, leave hashes | recomputed content hash ≠ stored hash → fails at that entry |
| Edit a past decision **and** re-hash it | the next entry's `prevHash` no longer matches → fails at the next entry |

The only way to forge history is to re-hash the edited entry **and every entry after it** — and even
then it won't match the hash already anchored on-chain (see [onchain-anchor.md](onchain-anchor.md)).

```
$ npm run verify-chain
1. Clean chain (4 entries): verify ok=true brokenAt=null
2. Tampered entry 1 conviction 0.6 -> 0.99 (without re-signing the chain)
3. Tampered chain: verify ok=false brokenAt=1 reason="content hash mismatch at entry 1 (entry was altered)"
```

## 5. Reversals (public self-correction)

An agent that changes its mind appends a new decision with `supersedes` pointing at the earlier entry's
index. The original is **never removed** — accountability means the correction is on the record, linked,
and itself part of the chain. See [integrations.md](integrations.md) for the reversal pattern.

## What to delegate

Persisting the ledger (DB, file, account) and any program that stores the anchor are core concerns —
use the installed `solana-dev` core skill for program/account/testing patterns.
