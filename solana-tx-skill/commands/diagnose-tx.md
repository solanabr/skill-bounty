---
description: "Diagnose why a Solana transaction signature or error failed to land"
---

You are diagnosing a failed or dropped Solana transaction. Drive the decision tree in [checklist.md](../skill/checklist.md) (Part 2) and hand off to the **tx-debugger** agent for non-trivial cases.

## Inputs to gather (ask only for what's missing)
- Signature (if one was produced)
- Raw `err` and program `logs`
- Requested CU limit and `unitsConsumed`
- Priority fee (CU price) bid
- Blockhash + `lastValidBlockHeight`
- Writable accounts touched
- Whether preflight was skipped, and the SDK in use

## Procedure
1. If a signature exists, fetch its status/metadata (`getSignatureStatuses`, then the transaction) to read `err`, `logs`, and `unitsConsumed`. **Shortcut:** run the bundled tool — `npx tsx bin/tx-doctor.ts <signature> --rpc <url>` (from `examples/reliable-send`) does this fetch + classification automatically and prints the category and fix.
2. Classify: no-signature reject / never-confirmed (expiry) / confirmed-with-err / too-large / compute-exceeded / intermittent / sign-timeout. Cross-reference [error-reference.md](../skill/error-reference.md) for the exact error string.
3. Decode any `InstructionError`/`Custom` code against the IDL or program error enum. ([simulation.md](../skill/simulation.md))
4. State the root cause, the category (transient → rebuild; deterministic → fix), and the single best fix with a code change.

## Guardrails
- Never recommend retrying a deterministic program error.
- If the cause is a hot-account fee market, recommend a higher account-scoped fee or Jito. ([jito-bundles.md](../skill/jito-bundles.md))
