# Marquee: Jupiter (quote → swap)

> **The gotcha:** Jupiter's `amount` is in the input token's **atomic base units**
> (lamports for SOL), not a decimal UI amount. Send `1.5` and you get a hard
> `HTTP 400 ParseIntError`; send a *valid* decimal that happens to parse and you'd
> swap the wrong magnitude. `slippageBps` is **basis points** (50 = 0.5%), and
> `/swap` wants the **entire** `quoteResponse` object echoed back — not a field
> from it.

Applies the four jobs ([SKILL.md](../SKILL.md)) to Jupiter's Swap API. Endpoints
and behaviors verified with live calls against `lite-api.jup.ag` / `api.jup.ag`
(2026-06-30).

## Job 4 first — Drift warning (the old host is dead)

Jupiter has moved hosts/versions; older tutorials are a trap:

| Path | Status |
|---|---|
| `quote-api.jup.ag/v6/quote` + `/v6/swap` | **DEAD** — host no longer resolves. Do not use. |
| `lite-api.jup.ag/swap/v1/quote` + `/swap/v1/swap` | **LIVE** — the classic flow below |
| `api.jup.ag/swap/v2/order` + `/swap/v2/execute` | **LIVE** — newer recommended flow |

If you find `quote-api.jup.ag/v6` in any example, that's drift — re-comprehend
against the current docs (https://dev.jup.ag, now `developers.jup.ag`). This file
documents the live **`/swap/v1`** path as the primary first-call-correct flow.

## Job 2 — Access & Auth (free host needs no key)

```
free / keyless:  https://lite-api.jup.ag        (no key; lowest rate limit)
keyed:           https://api.jup.ag             (x-api-key: $JUP_API_KEY)
```

- The free host takes **no key** — sending one to the wrong host or omitting it on
  the keyed host are both first-call failures. Pick the host that matches.
- Keyed requests put the key in the **`x-api-key` header** (key format `jup_...`),
  against `api.jup.ag`. Keyless is rate-limited (~0.5 RPS); paid tiers raise it.
- Never log the key.

## Job 1 — Discovery (quote, then swap)

Intent "swap 1.5 SOL for USDC" is a **two-call flow**, not one endpoint:

1. `GET /swap/v1/quote` — returns a routable **quoteResponse** (price, route, the
   numbers you'll echo back). This is "the price to swap" — not a spot `/price`.
2. `POST /swap/v1/swap` — turns that quote + your wallet into a signable
   **transaction**.

You need both, in order. Don't look for a single "swap" endpoint that takes a UI
amount and a wallet — that's not the shape.

## Job 3 — First-call-correct (atomic units, bps, whole quote)

### ❌ The call an agent gets wrong

Decimal UI amount and percent slippage:

```bash
# ❌ amount=1.5 (decimal) → HTTP 400: "amount cannot be parsed: ParseIntError"
curl "https://lite-api.jup.ag/swap/v1/quote\
?inputMint=So11111111111111111111111111111111111111112\
&outputMint=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v\
&amount=1.5\
&slippageBps=0.5"
```

Two errors: `amount=1.5` (must be atomic integer), `slippageBps=0.5` (bps is an
integer; 0.5% is `50`).

### ✅ The correct first call

Convert the UI amount to atomic units first (SOL has 9 decimals →
`1.5 * 10^9 = 1_500_000_000`), slippage as bps (`0.5% = 50`):

```bash
# ✅ atomic amount + bps slippage
curl "https://lite-api.jup.ag/swap/v1/quote\
?inputMint=So11111111111111111111111111111111111111112\
&outputMint=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v\
&amount=1500000000\
&slippageBps=50"
# → { "inAmount":"1500000000", "outAmount":"...", "slippageBps":50, "routePlan":[...], ... }
```

**Getting decimals right is the whole game.** SOL = 9, USDC/USDT = 6, others vary.
Don't assume — read the mint's `decimals` (Jupiter Tokens API
`GET https://api.jup.ag/tokens/v2/search?query=<mint>` returns `decimals`, or read
the SPL mint account). Then `atomic = ui * 10**decimals`.

### Then POST the *whole* quote to /swap

`/swap` wants the **entire unmodified `quoteResponse`** object from `/quote`, plus
`userPublicKey` — not a subset, not just `outAmount`:

```bash
# ✅ body wraps the ENTIRE /quote response
curl -X POST "https://lite-api.jup.ag/swap/v1/swap" \
  -H "Content-Type: application/json" \
  -d '{
    "quoteResponse": <PASTE THE ENTIRE /quote JSON HERE>,
    "userPublicKey": "<YOUR_WALLET_PUBKEY>"
  }'
# → { "swapTransaction": "<base64 v0 VersionedTransaction>", "lastValidBlockHeight": ..., ... }
```

The response field is **`swapTransaction`**: a base64-encoded **v0
VersionedTransaction**. Deserialize it, sign with the wallet, and send via a
Solana RPC (`sendRawTransaction`).

## The full flow (correct order)

1. **Resolve decimals** for the input mint, convert UI → atomic (`ui * 10**decimals`).
2. **GET `/swap/v1/quote`** with `inputMint`, `outputMint`, `amount` (atomic),
   `slippageBps` (bps) → get the full `quoteResponse`.
3. **POST `/swap/v1/swap`** with `{quoteResponse: <entire object>, userPublicKey}`
   → get `swapTransaction`.
4. **Deserialize + sign** the v0 VersionedTransaction with the wallet keypair.
5. **Send** the signed tx to a Solana RPC; confirm against `lastValidBlockHeight`.

## Newer V2 path (Jupiter-managed landing)

Jupiter also offers `GET /swap/v2/order` + `POST /swap/v2/execute` — **verified live and
keyless on `lite-api.jup.ag`** (2026-06-30). Pass `/order` a **`taker`** (the wallet
pubkey) and it returns a **`requestId`** plus a base64 **`transaction`** to sign;
`POST /swap/v2/execute` takes the **signed transaction + `requestId`** and lands it for
you. Same atomic-units + bps rules as V1. Prefer V1 above for the simplest first call;
reach for V2 when you want Jupiter to manage transaction landing.

Back: [discovery.md](../discovery.md) · [access-and-auth.md](../access-and-auth.md) ·
[first-call-correct.md](../first-call-correct.md) · [drift.md](../drift.md) · [SKILL.md](../SKILL.md)
