# Job 3 — First-call-correct: the exact request shape

You picked the right method (Job 1) and the key is in the right place (Job 2). The
call can still fail — or worse, *succeed wrongly* — if the shape is off. This is
where one-shot agents bleed the most calls, because the docs show a happy-path
example and leave the rules implicit.

## The four shape errors, in order of how often they bite

### 1. Placement — path vs query vs body

The same value belongs in different parts of the request per API. Putting it in
the wrong part is the classic `400`.

- **Path segment:** identifies a resource — `/asset/{id}`. Goes in the URL path.
- **Query param:** filters/options on a GET — `?limit=1000&page=1`.
- **Body field:** the payload of a POST/PUT — `{"ownerAddress": "..."}` or a
  JSON-RPC `params`.

Rule: **GET → inputs go in path + query; POST → inputs go in the body.** A field
the docs show in a JSON example is a body field; a field shown after `?` is a
query param. Don't move them.

JSON-RPC adds a twist: everything rides in the body, but the **param encoding**
differs by method family. Standard Solana RPC uses a **positional array**
(`params: ["<pubkey>", {...}]`); vendor DAS methods use a **named object**
(`params: {"ownerAddress": "..."}`). Same endpoint, different encoding — mixing
them is the single most common Helius first-call failure. See
[apis/helius.md](apis/helius.md).

### 2. Units — atomic vs UI, bps vs percent

The error that **succeeds** and so is the most dangerous: wrong units don't 400,
they execute with the wrong magnitude.

- **Atomic / base units vs UI decimals.** On-chain amounts are integers in the
  token's smallest unit. 1 SOL = `1_000_000_000` lamports (9 decimals); 1 USDC =
  `1_000_000` (6 decimals). An API field named `amount` almost always wants the
  **atomic integer**, not `1.5`. Convert with the token's decimals:
  `atomic = ui * 10**decimals`.
- **Basis points vs percent.** `slippageBps: 50` means 0.5%, not 50%. A field
  suffixed `Bps` is basis points (1 bps = 0.01%).
- **Always confirm the token's decimals before converting** — they vary (SOL 9,
  USDC/USDT 6, many SPL tokens 6 or 9). Read the mint, don't assume.

This is the Jupiter trap: `amount` is atomic input-token units and `slippageBps`
is bps. See [apis/jupiter.md](apis/jupiter.md).

### 3. Required-but-implicit fields

Fields the API requires that the example glosses over:

- **Idempotency keys / client refs** — payment and order APIs often require a
  unique key per request so a retry doesn't double-execute. Omit it and the first
  call may 400, or a retry may duplicate.
- **A whole object echoed back.** Some flows want you to POST back the *entire*
  response of a previous call, not a field from it. Jupiter's `/swap` wants the
  full `quoteResponse` object from `/quote`, plus `userPublicKey`. Sending a
  subset fails. See [apis/jupiter.md](apis/jupiter.md).
- **Exact enums.** String enums must match exactly — `"confirmed"` not
  `"Confirmed"`, the documented `sortDirection` values, etc. A near-miss is a 400.

### 4. Identity — which account/id is this field?

On Solana especially, "an address" is ambiguous. A field wanting a **pool**
pubkey, a **position** pubkey, a **token mint**, or an **owner wallet** will
reject the wrong kind even though all four are valid base58. The CLMM trap is
passing a token mint where a pool/position pubkey is required. See
[apis/clmm.md](apis/clmm.md).

## The pre-flight checklist

Before sending the first call, verify each:

```
[ ] PLACEMENT  every value in path / query / body where the API expects it
               (JSON-RPC: positional array vs named object — match the method family)
[ ] UNITS      atomic vs UI resolved; bps vs percent resolved; decimals confirmed
[ ] REQUIRED   idempotency key / full echoed object / exact enums present
[ ] IDENTITY   each pubkey is the RIGHT KIND (pool vs position vs mint vs owner)
```

Four checks. They catch the overwhelming majority of first-call failures — and
the units check catches the *silent* ones a 4xx never would.

## When the shape is genuinely complex

For a large or deeply-nested body, don't assemble it by hand from prose. Let
`gecko-surf` synthesize a schema-correct example from the OpenAPI spec — it
resolves placement and required fields deterministically and hides the auth.
See [gecko-surf-power-path.md](gecko-surf-power-path.md).

Next: [drift.md](drift.md) — the call worked once; here's how to survive the API changing.
