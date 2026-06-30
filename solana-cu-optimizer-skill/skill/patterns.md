# Measured Optimization Patterns

> Read when: you have a baseline + attribution and want to cut CU. Patterns are ranked by
> typical ΔCU ÷ effort. **Every number here is cited** (see [resources.md](resources.md));
> always re-measure on *your* program — absolute CU varies by toolchain and inputs.

Apply the cheapest high-impact pattern first. After each change, re-bench and report ΔCU
(see [regression-gate.md](regression-gate.md)). If a change does not move CU as predicted,
revert it and re-attribute (Two-Strike Rule).

---

## 1. Cache the PDA bump  ★ highest impact / lowest effort

Re-deriving a PDA with `find_program_address` loops bump values from 255 downward until it
finds the canonical one — expensive. Store the bump once and re-derive with
`create_program_address` (or Anchor's `bump = stored_bump`).

```rust
// SLOW — searches for the bump every call
let (pda, _bump) = Pubkey::find_program_address(&[b"vault", user.as_ref()], program_id);

// FAST — use the known bump (read from account state or passed in)
let pda = Pubkey::create_program_address(&[b"vault", user.as_ref(), &[bump]], program_id)?;
```

**Measured (Anza `cu_optimizations`):** `find_program_address` ≈ **12,136 CU** vs
`create_program_address` with a known bump ≈ **1,651 CU** — roughly **87% less** per
derivation. This is the single most common easy win, and the planted regression in this
skill's eval ([tools/examples/pda-bench](../tools/examples/pda-bench)) demonstrates it on
your toolchain.

## 2. Zero-copy deserialization for large accounts

Full Borsh deserialize/serialize copies the whole account in and out. For large accounts,
cast the bytes in place instead.

- **Anchor:** `#[account(zero_copy)]` + `AccountLoader` (see [anchor-tuning.md](anchor-tuning.md)).
- **Native/Pinocchio:** `bytemuck`/`arrayref` casts over `&[u8]`.

Savings scale with account size; large accounts can save **10,000+ CU** per touch. No
benefit (and added complexity) for tiny accounts — measure before adopting.

## 3. Remove logging on hot paths

Each `msg!` / `sol_log` costs a base amount plus per-byte CU; formatting (`format!`) adds
more. Strip logs from hot instructions or gate them behind a feature flag.

```rust
#[cfg(feature = "debug-logs")]
msg!("processing user {}", user);   // compiled out of release builds
```

Savings: hundreds to low-thousands of CU depending on log count and payload size.

## 4. Avoid heap allocation

The on-chain allocator is costly and the heap is small (32 KB default). Prefer stack
arrays and slices over `Vec`/`String`; avoid intermediate allocations in loops.

```rust
// Avoid: allocates per call
let key = format!("{}:{}", a, b);
// Prefer: write into a fixed buffer / compare bytes directly
```

## 5. Minimize and batch CPIs

Each cross-program invocation has fixed overhead plus re-validation of passed accounts.
Combine CPIs where semantically safe, and avoid CPIs inside loops. Savings: ~1,000+ CU per
avoided CPI (varies by callee).

## 6. `#[inline(always)]` on tiny hot helpers

Removes call overhead in the SBF target for small functions called in hot loops. Small per
call but compounds. Measure — inlining large functions can hurt.

## 7. Right-size `SetComputeUnitLimit`

Not an on-chain CU reduction, but a direct **fee** reduction and better scheduling. After
cutting an instruction's CU, lower the requested limit to match. See
[budget-model.md](budget-model.md).

## 8. Port the hot path to Pinocchio  ★ highest impact / highest effort

The nuclear option: re-implement a *proven-hot* instruction with `pinocchio` (`no_std`,
custom entrypoint, zero-copy account access). The `p-token` rewrite measured
`transfer` **4,645 → 76 CU** and `transfer_checked` **6,200 → 105 CU** (~95–98% reduction).

Only do this for paths you have benchmarked as hot, and only after patterns 1–6. You take
on manual account validation — never trade away safety for CU. See
[pinocchio-port.md](pinocchio-port.md).

---

## Ranking heuristic

| Pattern | Effort | Typical ΔCU | Try when |
|---|---|---|---|
| 1. Cache PDA bump | Low | ~10,000+/derivation | Any PDA re-derived on-chain |
| 3. Remove logs | Low | 100s–1,000s | Hot path with `msg!` |
| 7. Right-size limit | Low | fee win | Always, after any reduction |
| 6. Inline helpers | Low | small | Tiny fns in hot loops |
| 2. Zero-copy | Medium | scales w/ size | Large accounts |
| 4. Avoid heap | Medium | varies | Allocations in loops |
| 5. Batch CPIs | Medium | ~1,000+/CPI | Multiple/looped CPIs |
| 8. Pinocchio port | High | up to ~95–98% | Proven-hot program |

---

**Next:** Anchor-specific mechanics in [anchor-tuning.md](anchor-tuning.md); gate the win
in [regression-gate.md](regression-gate.md).
