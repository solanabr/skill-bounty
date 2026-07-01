# Marquee: CLMM — Orca Whirlpools · Raydium CLMM · Meteora DLMM

> **The gotcha (two of them):**
> 1. **Identity** — you must pass the **pool / position pubkey**, not a token
>    mint. All four are valid base58, so the wrong one doesn't look wrong — it just
>    returns nothing or errors. A concentrated-liquidity protocol has a separate
>    POOL account and POSITION accounts (the position is usually an NFT); a token
>    mint is neither.
> 2. **Ticks/bins are not prices.** A position's range is integer `tickLowerIndex/
>    tickUpperIndex` (Orca/Raydium) or `binId + binStep` (Meteora). Reading a tick
>    index as a price is wrong — price needs exponentiation *and* a decimal
>    adjustment.

Applies the four jobs ([SKILL.md](../SKILL.md)) to the three major Solana
concentrated-liquidity protocols. SDK/API entry points verified against official
repos and docs (2026-06-30).

## Job 1 — Discovery (pool read vs position read are different calls)

"My liquidity" is a **position** read; "the pool's price/liquidity" is a **pool**
read. They take different identifiers. Pick by what you have:

| Protocol | SDK (npm) | Read a pool | Read a user's positions |
|---|---|---|---|
| **Orca Whirlpools** | `@orca-so/whirlpools` (needs web3.js **v2** / `@solana/kit`) | `fetchWhirlpool(rpc, poolAddress)` — or `fetchConcentratedLiquidityPool(rpc, mintA, mintB, tickSpacing)` to derive it | `fetchPositionsForOwner(rpc, walletAddress)` |
| **Raydium CLMM** | `@raydium-io/raydium-sdk-v2` | `raydium.clmm.getRpcClmmPoolInfos({ poolIds: [poolId] })` | `raydium.clmm.getOwnerPositionInfo({ programId: CLMM_PROGRAM_ID })` |
| **Meteora DLMM** | `@meteora-ag/dlmm` | `DLMM.create(connection, lbPairAddress)` | `dlmmPool.getPositionsByUserAndLbPair(walletPubkey)` |

Note Orca's two pool-readers take **different identifier types**: `fetchWhirlpool`
wants the **pool address**; `fetchConcentratedLiquidityPool` wants **two mints +
tickSpacing** and derives the pool for you. Pick the one matching what you have.

## Job 2 — Access & Auth (it's RPC, not an API key)

These are SDKs over a Solana **RPC connection** — "auth" here means a working RPC
endpoint and the right network, not an API key. The common miss is pointing the
SDK at the wrong network (devnet RPC for a mainnet pool → empty). Use a real
mainnet RPC (e.g. your Helius mainnet URL — see [helius.md](helius.md)).

For **read-only pool data without an SDK or wallet**, each protocol has a REST API:

| Protocol | REST base | Example |
|---|---|---|
| Orca | `https://api.orca.so/v2` | `GET /v2/solana/pools` , `/v2/solana/pools/search` |
| Raydium | `https://api-v3.raydium.io` | `GET /pools/info/ids` (envelope `{id,success,data}`); Swagger at `/docs/` |
| Meteora | `https://dlmm-api.meteora.ag` | `GET /pair/all` (array of LB pairs), `/pair/{address}` |

## Job 3 — First-call-correct

### ❌ The call an agent gets wrong (identity)

Passing a **token mint** where the **pool address** is required:

```ts
// ❌ WRONG: SOL mint is not a Whirlpool pool account
const pool = await fetchWhirlpool(
  rpc,
  address("So11111111111111111111111111111111111111112"), // ← a token MINT, not a pool
);
```

The equivalent miss elsewhere: a token mint instead of the **Raydium CLMM pool
id** in `getRpcClmmPoolInfos`, or instead of the **Meteora LbPair address** in
`DLMM.create`.

### ✅ The correct first call

Either pass the actual pool address, or derive the pool from the token pair:

```ts
// ✅ (A) you have the pool address
const pool = await fetchWhirlpool(rpc, address("<WHIRLPOOL_POOL_ADDRESS>"));

// ✅ (B) you only have the token pair — derive the pool from mints + tickSpacing
const pool = await fetchConcentratedLiquidityPool(
  rpc,
  address("So11111111111111111111111111111111111111112"), // tokenMintOne (SOL)
  address("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"), // tokenMintTwo (USDC)
  64,                                                       // tickSpacing
);
```

For positions: you don't pass a position address you guessed — positions are
**NFTs the wallet holds**, so the SDK enumerates them from the **owner wallet**
(Orca `fetchPositionsForOwner(rpc, wallet)`; Raydium scans the owner's NFTs given
the `CLMM_PROGRAM_ID`; Meteora `getPositionsByUserAndLbPair(wallet)`).

### The second gotcha: a tick is not a price

A position's range comes back as integer indices, not prices:

- **Orca / Raydium (ticks):** `price = 1.0001^tick × 10^(decimalsA − decimalsB)`.
  Each tick = 1 basis point of price change; the **token decimals are a required
  input** to get a real price. Pools store `sqrtPrice` (Q64.64 fixed-point) +
  `tickCurrentIndex`, not a float — convert `sqrtPrice → price → tick` last
  (it's lossy). Orca helpers: `tickIndexToPrice`, `priceToTickIndex`,
  `sqrtPriceToPrice` (in `@orca-so/whirlpools-core`). Raydium uses the same
  Uniswap-v3-style base-1.0001 tick math.
- **Meteora (bins):** `price = (1 + binStep/10000)^binId`, then decimal-adjusted.
  binStep is in basis points. Helpers: `getPriceOfBinByBinId`, `getBinIdFromPrice`,
  and `toPricePerLamport` / `fromPricePerLamport` (the raw SDK price is per-lamport
  — convert to a human price with the decimals).

So `tickLowerIndex: -18000` is **not** a price of -18000 (or 18000); it's an index
you exponentiate and decimal-adjust. Treating the index as the price is the
canonical CLMM range bug.

## Job 4 — Drift

- Orca's `@orca-so/whirlpools` requires **web3.js v2 / `@solana/kit`** and is
  incompatible with web3.js v1; the legacy v1 path is `@orca-so/whirlpools-sdk`.
  A version mismatch here is a "drift" failure at install/import, not at call time.
- Orca docs moved `dev.orca.so` → `docs.orca.so` (TypeDoc still under
  `dev.orca.so/ts/...`). If a doc link 404s, that's the move — re-comprehend.
- These SDKs version their account layouts; a decode error after an upgrade is
  drift — bump the SDK and re-read the current types, don't hand-massage bytes.

Back: [discovery.md](../discovery.md) · [access-and-auth.md](../access-and-auth.md) ·
[first-call-correct.md](../first-call-correct.md) · [drift.md](../drift.md) · [SKILL.md](../SKILL.md)
