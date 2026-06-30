# Resources & Pinned Sources

> Every version number and CU figure in this skill traces to a source here. Re-verify on a
> calendar cadence (this skill is dated **2026-06**) and bump the numbers in
> [SKILL.md](SKILL.md) when they change.

## Benchmark harness — Mollusk

- Repo: https://github.com/anza-xyz/mollusk
- Bencher docs: https://docs.rs/mollusk-svm-bencher/latest/mollusk_svm_bencher/
- Versions (crates.io): `mollusk-svm` **0.13.4**, `mollusk-svm-bencher` **0.13.4**
  - https://crates.io/crates/mollusk-svm
  - https://crates.io/crates/mollusk-svm-bencher

## Toolchain versions (crates.io / releases, as of 2026-06)

| Crate / tool | Version | Source |
|---|---|---|
| anchor-lang / anchor-cli | 1.1.2 | https://crates.io/crates/anchor-lang |
| solana-program | 4.0.0 | https://crates.io/crates/solana-program |
| solana-sdk | 4.0.1 | https://crates.io/crates/solana-sdk |
| pinocchio | 0.11.2 | https://crates.io/crates/pinocchio |
| Agave (validator + CLI) | v4.1.0 | https://github.com/anza-xyz/agave/releases |
| Agave install | `sh -c "$(curl -sSfL https://release.anza.xyz/stable/install)"` | https://docs.anza.xyz/cli/install |

## Compute budget & limits

- Compute budget reference: https://solana.com/docs/core/fees/compute-budget
  - Default 200,000 CU/non-builtin ix; builtins 3,000 CU; max **1,400,000 CU per transaction**.
- Optimization guide (block limit 60M): https://solana.com/developers/guides/advanced/how-to-optimize-compute
- SIMD status (block-limit proposals): https://simd.mixy.one/
  - SIMD-0256 (60M, basis for current), SIMD-0286 (→100M, **proposed / not live as of 2026-06**).
  - ⚠️ Conflicting 2025 reports on SIMD-0286 status; the active block limit remains 60M.
    Verify against the live cluster before asserting 100M.

## CU figures cited in patterns.md

- PDA derivation costs (Anza `cu_optimizations`):
  https://github.com/solana-developers/cu_optimizations/blob/main/readme.md
  - `find_program_address` ≈ **12,136 CU**; `create_program_address` (known bump) ≈ **1,651 CU**;
    cached-bump Anchor ≈ ~1,600 CU (≈87% savings).
- p-token / Pinocchio token reductions:
  - https://www.helius.dev/blog/solana-p-token
  - https://solanafloor.com/news/solana-s-new-p-token-upgrade
  - `transfer` **4,645 → 76 CU**; `transfer_checked` **6,200 → 105 CU** (~95–98% reduction).

## Compute Budget instruction names

- On-chain: `SetComputeUnitLimit(u32)`, `SetComputeUnitPrice(u64 micro-lamports)`.
- TS: `ComputeBudgetProgram.setComputeUnitLimit({ units })`,
  `ComputeBudgetProgram.setComputeUnitPrice({ microLamports })`.
  - https://solana.com/docs/core/fees/compute-budget

## Core skill (installed alongside)

- solana-dev-skill: https://github.com/solana-foundation/solana-dev-skill
- Surfpool (mainnet-fork testing, for realistic CU confirmation): https://github.com/txtx/surfpool

## Bencher crate pairing (important)

`mollusk-svm` 0.13.4 builds on the **solana 3.x crate line** for accounts/instructions, so
the off-chain bencher must use the *same* granular crates — not the `solana-sdk` 4.x umbrella
(which pulls a conflicting line and fails to compile). Verified with `cargo tree -p mollusk-svm`:

| Crate (bencher) | Version | Why |
|---|---|---|
| solana-account | 3.4.0 | `Account` type passed to `.bench()` |
| solana-instruction | 3.3.0 | `Instruction::new_with_bytes` |
| solana-pubkey | 4.1.0 (feature `curve25519`) | `Pubkey`, `find_program_address` |

The on-chain program (`tools/examples/pda-bench`) is a separate compilation unit and pins
`solana-program` 4.0.0; its `.so` loads in mollusk regardless (stable SBF ABI).

> **Verification note:** two facts are time-sensitive — re-check at build time:
> (1) the live block CU limit (SIMD-0286 status); (2) the mollusk↔solana crate pairing above
> (`mollusk-svm` tracks Agave). Run `cargo build -p cu-bencher` before relying on benches.
