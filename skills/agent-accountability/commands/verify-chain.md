---
description: "Verify a hash-chained decision ledger is intact and detect any tampering"
---

You are verifying the integrity of an agent's decision ledger.

## Overview
Recompute the hash chain and report whether it is intact, and if not, exactly where it broke.

## Steps

1. **Load the chain** (array of `{ index, prevHash, decision, hash }`).

2. **Verify.** `npm run verify-chain` runs the bundled demo (build → verify clean → tamper → detect).
   To verify a real chain, call `verifyChain(chain)` from
   [verdict-and-chain.md](../skill/verdict-and-chain.md). It returns `{ ok, brokenAt, reason }`.

3. **Interpret.**
   - `ok: true` → no entry was altered, reordered, or deleted.
   - `ok: false, brokenAt: i` → entry `i` was edited (content hash mismatch) **or** entry `i-1` was
     edited and re-hashed (so `i`'s `prevHash` no longer matches). The reason string says which.

4. **Cross-check the anchor.** If a head was anchored on-chain ([onchain-anchor.md](../skill/onchain-anchor.md)),
   compare `headHash(chain)` against the anchored value. A local chain that verifies but disagrees with
   the on-chain head means history was rewritten after anchoring.

## Guardrails
- Verification is read-only; it signs/sends nothing.
- If verification behaves unexpectedly twice on the same input, STOP and ask (two-strike rule).
