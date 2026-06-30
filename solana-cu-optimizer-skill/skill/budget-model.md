# The Compute Budget Model

> Read when: you need to reason about CU limits, the block ceiling, or how CU maps to fees.
> Sources pinned in [resources.md](resources.md). **Verify the block limit against the live cluster** — it is governed by SIMD proposals and changes.

## Limits (as of June 2026)

| Limit | Value | Notes |
|-------|-------|-------|
| Default per non-builtin instruction | **200,000 CU** | Applied when no `SetComputeUnitLimit` is present |
| Per builtin instruction | **3,000 CU** | System / Stake / Vote, etc. |
| Default tx budget (no request) | `(builtins × 3,000) + (non-builtins × 200,000)` | Capped at the per-tx max |
| **Max per transaction** | **1,400,000 CU** | `SetComputeUnitLimit` is clamped to this. The common phrase "1.4M per instruction" is really the per-**tx** ceiling. |
| **Block limit** | **60,000,000 CU** | Current. SIMD-0286 proposes 100M but is **not live** — do not assume it. |

Key consequence: an instruction that needs >200,000 CU **must** include a
`SetComputeUnitLimit` or it fails with `ExceededMaxComputeUnits`. But blindly requesting
1,400,000 is also wrong — it inflates fees and worsens scheduling. Request the **measured**
value plus a small margin.

## The two compute-budget knobs

These are distinct instructions from the Compute Budget program:

| On-chain instruction | TS (`@solana/web3.js`) | Controls |
|---|---|---|
| `SetComputeUnitLimit(u32)` | `ComputeBudgetProgram.setComputeUnitLimit({ units })` | How much CU the tx may consume |
| `SetComputeUnitPrice(u64)` | `ComputeBudgetProgram.setComputeUnitPrice({ microLamports })` | Price per CU (the priority-fee component) |

## Why the CU *limit* is a cost lever

The priority fee a transaction pays is approximately:

```
priority_fee (lamports) ≈ compute_unit_limit × compute_unit_price (µlamports/CU) / 1_000_000
```

So lowering the requested **limit** directly lowers the fee at any given price — and a
tighter limit also schedules better under congestion. This is the one place CU
optimization and runtime cost meet.

**Right-size the limit:**

```ts
import { ComputeBudgetProgram } from "@solana/web3.js";

// measuredCu comes from Mollusk / simulation (see measure.md)
const MARGIN = 1.1; // ~10% headroom for account-size / state variance
const units = Math.ceil(measuredCu * MARGIN);

const ixs = [
  ComputeBudgetProgram.setComputeUnitLimit({ units }),
  ComputeBudgetProgram.setComputeUnitPrice({ microLamports }), // sizing this is OUT OF SCOPE
  yourInstruction,
];
```

> **Scope boundary:** choosing `microLamports` (priority-fee *delivery* / landing strategy)
> is **not** this skill's job — that depends on live congestion and is a transaction-landing
> concern. This skill only ensures `units` reflects a real measurement. Hand fee/landing
> tuning to a transaction-reliability skill.

## Practical checklist

- [ ] Measure the instruction's CU (Mollusk + confirm on a fork — see [measure.md](measure.md)).
- [ ] If >200k, add `SetComputeUnitLimit(measured × ~1.1)`. Never ship a blind 1.4M.
- [ ] If you reduced the instruction's CU, **lower the requested limit too** — the savings
      are only realized in fees if the limit drops.
- [ ] Re-confirm you are under the per-tx 1.4M cap across *all* instructions in the tx.

---

**Next:** find the savings in [patterns.md](patterns.md).
