# Transaction Fee Fundamentals

Read this when you need the mental model behind every other file: what a Solana transaction costs, why, and the limits you operate inside.

## The Two Real Costs

A Solana transaction fee has exactly two parts:

```
total_fee = base_fee + priority_fee
```

### Base fee

- **5,000 lamports per signature**, fixed.
- 50% burned, 50% to the validator.
- Most transactions have one signature → 5,000 lamports (0.000005 SOL). Multisig / multi-signer transactions pay per signature.

### Priority fee

Optional, but in practice required under any contention. It buys priority in the leader's scheduling queue.

```
priority_fee_lamports = ceil( compute_unit_price_micro_lamports × compute_unit_limit / 1_000_000 )
```

- 100% goes to the validator (none burned).
- It is based on the CU **limit you request**, not the CU you actually consume. Over-requesting CU therefore costs you money even if the transaction uses less.
- `compute_unit_price` is denominated in **micro-lamports per CU** (1 lamport = 1,000,000 micro-lamports).

Worked example: a swap with a 200,000 CU limit at 10,000 micro-lamports/CU pays
`ceil(10_000 × 200_000 / 1_000_000)` = **2,000 lamports** in priority fee, on top of the 5,000 base.

## Compute Units (CU)

CU measure the computational work a transaction performs — Solana's "gas."

| Operation | Approx CU |
|-----------|-----------|
| SOL transfer | ~150 |
| SPL token transfer | ~5,000–10,000 |
| DEX swap (Raydium/Orca) | ~50,000–200,000 |
| Complex multi-CPI tx | up to the cap |

Hard limits (2026):

- **Max 1,400,000 CU per transaction.**
- **Default 200,000 CU per non-builtin instruction** if you set no explicit limit. This default is almost always wrong: too low for a multi-instruction tx (it fails with "exceeded CUs"), or wastefully high for a simple one (you overpay priority fee). **Always set an explicit limit from simulation.** → [compute-budget.md](compute-budget.md)

## Local Fee Markets (the key 2026 insight)

Solana priority fees are **per-account, not global.** A fee market forms only around the specific *writable* accounts a transaction touches.

Consequence: during a hot meme-coin launch, only transactions writing to *that pool's* accounts pay elevated fees. A simple SOL transfer or a swap on an unrelated pool pays essentially nothing extra at the same moment. This is structurally different from Ethereum, where one popular mint raises gas for everyone.

Practical implication for fee estimation: **scope your priority-fee estimate to the writable accounts your transaction actually writes to**, not to a network-wide average. A global average over- or under-prices you depending on which accounts you touch. → [priority-fees.md](priority-fees.md)

## Network Context (2026)

- **Client diversity**: Firedancer now carries a meaningful share of mainnet stake alongside Agave. A bug in one client no longer threatens the whole network, and blocks pack more fully and evenly — fewer artificial congestion spikes that force fee competition.
- **Jito dominates time-sensitive landing**: the Jito-Solana client runs under the large majority of active stake, and Jito tips account for the majority of priority-fee volume. Any transaction that must land during real contention is effectively competing in Jito's auction whether you use bundles or not. → [jito-bundles.md](jito-bundles.md)

## Mental Model: Three Levers + One Side Path

When a transaction must land, you tune:

1. **CU limit** — set it tight from simulation (affects both failure risk and fee). → [compute-budget.md](compute-budget.md)
2. **CU price (priority fee)** — bid it to the writable-account fee market. → [priority-fees.md](priority-fees.md)
3. **Blockhash freshness + retries** — keep re-sending the same signed tx until its blockhash expires. → [sending-and-confirming.md](sending-and-confirming.md)

And the side path: **Jito tips/bundles** for atomicity, ordering, and contention bypass. → [jito-bundles.md](jito-bundles.md)
