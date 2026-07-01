---
description: Make an unfamiliar Solana/crypto API first-call-correct — pick the right endpoint, place the credential, get the exact request shape, and emit a ready-to-run call. Usage: /comprehend-api <api-or-openapi-url-or-pasted-docs> [intent]
---

# /comprehend-api

Run the four-job comprehension procedure on an API the agent doesn't already know,
and emit the **correct first call** for the user's intent.

**Arguments:** an API docs URL, an OpenAPI spec URL, or pasted docs — plus the
intent (what the user wants to do). If the intent is missing, ask for it.

## Steps

1. **Identify the surface.** Is it JSON-RPC (one URL, method in the body — e.g.
   Helius) or REST (operation is the path — e.g. Jupiter, the CLMM data APIs)?
   This tells you where the operation name lives.
2. **Discovery.** Restate the intent as *inputs you have → output you want*. Pick
   the one method/endpoint that takes what the user has and returns what they want.
   Prefer the narrowest current (non-deprecated) fit. (See `skill/discovery.md`.)
3. **Access & Auth.** Determine WHERE the credential goes (URL query / header /
   body) and WHICH host+scope (free vs keyed, mainnet vs devnet). Show it as a
   placeholder env var (`$API_KEY`) — never a real key, never in a log.
   (See `skill/access-and-auth.md`.)
4. **First-call-correct.** Resolve the shape: placement (path/query/body; for
   JSON-RPC, positional array vs named object), units (atomic vs UI, bps vs
   percent — confirm token decimals), required-but-implicit fields (idempotency
   keys, a whole echoed object, exact enums), and identity (pool vs position vs
   mint vs owner pubkey). (See `skill/first-call-correct.md`.)
5. **Emit the call.** Output ready-to-run curl (or code), the one-line reason this
   endpoint answers the intent, the specific gotcha avoided, and a drift note (the
   version/host pinned). (See `skill/drift.md`.)

## Marquee shortcuts

If the API is one of these, load its playbook directly:
- Helius (RPC + DAS) → `skill/apis/helius.md`
- Jupiter (quote → swap) → `skill/apis/jupiter.md`
- CLMM (Orca / Raydium / Meteora) → `skill/apis/clmm.md`

## No hand-written file? Use the power-path

If there's no playbook and you have an OpenAPI URL, comprehend it mechanically:

```bash
pip install "gecko-surf[serve]"
gecko <openapi-url>      # serves first-call-correct tools over MCP
```

See `skill/gecko-surf-power-path.md`.

## Notes
- Never brute-force retry a 4xx. Diagnose which of the four jobs missed first.
- Units are load-bearing: a wrong-unit call *succeeds* for the wrong amount.
- If you can't verify a spec detail, say so — don't invent a field or host.
