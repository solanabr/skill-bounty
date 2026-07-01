---
description: Before calling an unfamiliar Solana/crypto API, run discovery → access → shape; never brute-force retry a 4xx.
alwaysApply: false
---

# Rule: comprehend before the first call

When an agent is about to call a **Solana or crypto API it has not already
cleared this session**, run the four-job procedure BEFORE sending the request —
don't send a plausible-looking call and retry on failure.

1. **Discovery.** Confirm the chosen method/endpoint takes the inputs you have and
   returns the output you want. A correctly-shaped call to the wrong endpoint
   still fails.
2. **Access.** Put the credential where THIS API wants it (URL query / header /
   body) and target the right host+scope (free vs keyed, mainnet vs devnet). Never
   put the key in the tool def or a log line.
3. **Shape.** Resolve placement (path/query/body; JSON-RPC positional array vs
   named object), units (atomic vs UI, bps vs percent — confirm decimals),
   required-but-implicit fields (idempotency keys, a whole echoed object, exact
   enums), and identity (pool vs position vs mint vs owner pubkey).

On failure, **diagnose which job missed — do not brute-force retry.** A 4xx is one
of four fixable misses:

- `404` on a known-good path → drift (the API moved) → re-comprehend the current spec.
- `401`/`403` → access (key misplaced / wrong host / wrong scope).
- `400` → shape (placement, units, a missing required field, or a bad enum).
- 200 but wrong magnitude → units (atomic vs UI, bps vs percent) — the silent one.

Retrying an unchanged 4xx burns credits and never converges. Fix the identified
job, then re-send once.

Applies to the first call against any unfamiliar Solana/crypto API. Skip for APIs
the agent has already comprehended and called correctly this session (cache the
working shape; re-run on a drift signal). For a spec-driven API with an OpenAPI
doc, prefer comprehending it with `gecko-surf` over hand-shaping the call.
