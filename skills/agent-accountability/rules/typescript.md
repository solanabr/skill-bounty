---
globs:
  - "src/**/*.ts"
  - "examples/**/*.ts"
  - "test/**/*.ts"
exclude:
  - "**/node_modules/**"
  - "**/dist/**"
  - "**/*.d.ts"
---

# TypeScript Standards for Accountability Code

These rules apply to the ledger, calibration, adapter, and anchor code.

## Determinism and integrity
- Serialize with the canonical serializer, never raw `JSON.stringify`, anywhere a value is hashed.
- Reject non-finite numbers (`NaN`/`Infinity`) and `undefined` rather than letting them serialize.
- Keep `appendDecision`, `verifyChain`, and the scoring engine **pure** (only Node `crypto`): no network,
  no clock, no randomness. Side-effecting code (fetch, wallet, fs) lives at the edges.

## No hardcoding
- No literal program ids, RPC urls, API keys, mints, amounts, slippage, or magic numbers. Use the SDK
  constant (`MEMO_PROGRAM_ADDRESS`) and `process.env` with documented defaults.
- Secrets never enter source or git. `.env`, `*.key`, `*.pem`, keypair JSONs stay gitignored.

## Type safety
- `strict` + `noUncheckedIndexedAccess`. No `any` in exported surfaces; validate external input (API
  payloads, fixtures) before use and narrow with explicit checks.
- Probabilities are validated to `[0,1]`; outcomes to `{0,1}`. Bad input throws.

## Honesty
- Label synthetic fixtures as synthetic; never present them as real measurements.
- Any claimed on-chain effect must be backed by a real signature produced by a real run.

## Tests
- A tamper test is mandatory: edit an entry → `verifyChain` rejects it; re-hash it → the next link breaks.
- Run examples before claiming they work. Two-strike rule: same failure twice → STOP and ask.
