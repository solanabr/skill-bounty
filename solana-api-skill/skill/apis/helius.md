# Marquee: Helius (RPC + Digital Asset Standard)

> **The gotcha:** Helius serves standard Solana JSON-RPC *and* the Digital Asset
> Standard (DAS) API on the **same endpoint** — but they take params differently.
> Standard RPC wants a **positional array**; DAS wants a **named object**. Agents
> reflexively use the array convention they learned for `getBalance`, and every
> DAS call fails with "invalid params." That, plus the API key living in the
> **URL**, is the whole first-call lesson.

Applies the four jobs ([SKILL.md](../SKILL.md)) to Helius. All specifics verified
against https://www.helius.dev/docs (2026-06-30).

## Job 2 first — Access & Auth (it's in the URL)

Helius is JSON-RPC over one host. The **API key is a URL query param**, and the
**network is the host**:

```
mainnet:  https://mainnet.helius-rpc.com/?api-key=$HELIUS_API_KEY
devnet:   https://devnet.helius-rpc.com/?api-key=$HELIUS_API_KEY
```

- Forget `?api-key=` → `401`. A mainnet key against `devnet.helius-rpc.com` reads
  devnet state (empty/wrong results), not mainnet — the **network is in the host**,
  not a param.
- Never log the full URL with the key in it; redact the query string before raising.

## Job 1 — Discovery (which method, and which family)

Two method families share the one endpoint:

| Family | Examples | Answers |
|---|---|---|
| **Standard Solana RPC** | `getBalance`, `getAccountInfo`, `getTokenAccountsByOwner`, `getProgramAccounts` | native/account/program reads |
| **DAS** (Helius extension) | `getAsset`, `getAssetsByOwner`, `getAssetsByCreator`, `searchAssets`, `getAssetProof` | NFTs / compressed NFTs / fungible *assets* |

Intent "the NFTs a wallet holds" → **`getAssetsByOwner`** (DAS). Not a `/nfts`
route (there isn't one — it's JSON-RPC), and not a `getAsset` loop (you don't have
the asset ids yet; you have the owner). The method that takes what you have (the
owner) and returns what you want (its assets) is `getAssetsByOwner`.

## Job 3 — First-call-correct (named object, not positional array)

This is the trap. **DAS params are a named object.** The same agent that correctly
calls `getBalance` with a positional array carries that habit to DAS and fails.

### ❌ The call an agent gets wrong

Positional-array params (the standard-RPC habit) — DAS rejects this with an
invalid-params error:

```json
{
  "jsonrpc": "2.0",
  "id": "1",
  "method": "getAssetsByOwner",
  "params": ["86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY", 1, 1000]
}
```

### ✅ The correct first call

Named-object params:

```bash
curl -s "https://mainnet.helius-rpc.com/?api-key=$HELIUS_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": "1",
    "method": "getAssetsByOwner",
    "params": {
      "ownerAddress": "86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY",
      "page": 1,
      "limit": 1000
    }
  }'
```

Response (note the pagination envelope):

```jsonc
{
  "jsonrpc": "2.0",
  "id": "1",
  "result": {
    "total": 1,
    "limit": 1000,
    "page": 1,
    "items": [ /* asset objects */ ],
    "last_indexed_slot": 365750752
  }
}
```

### Contrast: a standard-RPC method on the *same* endpoint

```jsonc
// getBalance — POSITIONAL ARRAY (standard Solana RPC convention)
{ "jsonrpc": "2.0", "id": "1", "method": "getBalance",
  "params": ["86xCnPeV...", { "commitment": "confirmed" }] }
```

Same URL, **different param encoding**. The family decides the encoding: standard
RPC → array; DAS → object. Get this wrong and the call fails before anything else.

### Pagination (don't stop at page 1)

- `limit` max is **1000** records per call (Helius docs confirm the max; the default
  when omitted is **undocumented**) — so **pass `1000` explicitly** rather than relying
  on an unstated default.
- Page-based: increment `page` until `items.length < limit` (or `total` is reached).
- For very large owners (hundreds of thousands of assets), switch to cursor
  pagination with `before` / `after` instead of `page`.

## Job 4 — Drift

- `staked.helius-rpc.com` is **deprecated** (staked routing is now default on paid
  plans). If you pinned that host, re-comprehend.
- For transaction history, prefer **standard Solana RPC**: `getSignaturesForAddress`
  (list signatures for the address) → `getTransaction` (fetch each). Helius's parsed
  "Enhanced Transactions" history is a moving target — if a parsed-history endpoint
  `404`s or a field vanishes, that's drift; fall back to the standard RPC pair above,
  don't hand-patch the parsed call.

## Cost note (so the agent paginates sanely)

Helius bills in **credits**: most standard RPC methods = **1 credit**; **DAS
methods = 10 credits each**; Enhanced Transactions = 100. Free tier: ~1M
credits/month, 10 RPC req/s, but only **~2 req/s for DAS + Enhanced combined** —
so loop pages deliberately, at `limit=1000`, not in a tight burst.

Back: [discovery.md](../discovery.md) · [access-and-auth.md](../access-and-auth.md) ·
[first-call-correct.md](../first-call-correct.md) · [SKILL.md](../SKILL.md)
