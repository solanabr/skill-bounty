# Job 1 — Discovery: pick the right call among many

A real API has hundreds of methods. The agent's first failure is usually not a
bad request — it's a request to the **wrong endpoint**. Discovery is the job of
turning an intent into the *one* call that answers it.

## The mistake

Grepping the docs for a keyword and calling the first hit. "I need NFTs" → search
"nft" → call a `/nfts` route that returns metadata, not ownership. Or "get my
balance" → `getBalance` (native SOL only) when the intent was an SPL token balance
(`getTokenAccountsByOwner`). The keyword matched; the **semantics** didn't.

## The procedure

### 1. State the intent as inputs → output

Write it down concretely before you look at the docs:

```
I HAVE:  an owner wallet (base58 pubkey)
I WANT:  the list of NFTs it holds, with metadata
```

This forces the two things discovery ranks on: the **inputs you can supply** and
the **output field you need**.

### 2. Map to resource + verb, not the marketing name

APIs name endpoints by *resource and operation*, not by the user's words.

| User says | Likely lives under |
|---|---|
| "my NFTs" | `getAssetsByOwner` (Helius DAS), not `/nfts` |
| "the price to swap" | `/quote` (Jupiter), not `/price` |
| "my LP position" | a *position* account read (CLMM), not the pool |
| "token balance" | `getTokenAccountsByOwner`, not `getBalance` |

When in doubt, list the candidate methods whose **name or response schema mentions
your output field**, then filter.

### 3. Rank the candidates

Among methods that could match, prefer the one where:

1. **You can supply every required input.** A method needing a `poolId` you don't
   have is the wrong method even if its name fits — find the one keyed on what you
   *have* (the owner, the mint).
2. **The response actually contains your output field.** Read the response schema,
   not just the summary. "Get asset" that returns metadata but not `ownership`
   doesn't answer "who owns it."
3. **It's the narrowest fit.** A specific method (`getAssetsByOwner`) beats a
   general one (`searchAssets` with a filter) when both work — fewer params to get
   wrong, fewer ways to mis-shape the first call.
4. **It's the current one.** Prefer the non-deprecated, version-pinned variant
   (see [drift.md](drift.md)).

### 4. Confirm before calling

One-line sanity check: *"Does this method take what I have and return what I
want?"* If either half is no, you picked wrong — back up to step 2. This single
check prevents most first-call failures, because a correctly-shaped call to the
wrong endpoint still fails.

## RPC vs REST: two discovery surfaces

Solana APIs come in two flavors and discovery differs:

- **JSON-RPC** (Helius, any Solana node): one URL, the *method name* is in the
  body (`"method": "getAssetsByOwner"`). Discovery = picking the method string.
  Beware: standard RPC methods and vendor extensions (DAS) share one endpoint but
  have **different param conventions** — see [first-call-correct.md](first-call-correct.md).
- **REST** (Jupiter, the CLMM data APIs): the operation is the *path*
  (`/swap/v1/quote`). Discovery = picking the path + HTTP verb.

Knowing which surface you're on tells you *where the operation name lives* — the
first thing to get right.

## When there are genuinely too many

If the surface is large and undocumented, don't brute-force it. **Comprehend it
mechanically**: feed the OpenAPI spec to `gecko-surf`, which builds a lexical
intent→endpoint catalog and returns question-shaped tools — discovery becomes a
search over already-correct tool defs. See [gecko-surf-power-path.md](gecko-surf-power-path.md).

## Worked examples

- Helius: "NFTs of a wallet" → `getAssetsByOwner`, not a positional `getAsset`
  loop — [apis/helius.md](apis/helius.md).
- Jupiter: "swap price" → `/quote` (returns a routable quote), not a spot
  `/price` — [apis/jupiter.md](apis/jupiter.md).
- CLMM: "my liquidity" → a *position* read keyed on the position pubkey, not the
  pool — [apis/clmm.md](apis/clmm.md).

Next: [access-and-auth.md](access-and-auth.md) — once you've picked the call, get the key in the right place.
