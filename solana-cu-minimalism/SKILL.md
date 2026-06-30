---
name: solana-cu-minimalism
description: Applies a compute-unit (CU) minimalism checklist when writing or modifying Solana on-chain program code (Anchor or Pinocchio, Rust), and when reviewing existing instruction handlers specifically for compute-unit efficiency. Use whenever the user asks to implement a new Solana instruction handler, account struct, or CPI call; whenever they mention "compute units", "CU budget", "optimize my program", "reduce CU usage", "CU profiling", "ComputeBudgetExceeded", or run commands like /profile-cu or /benchmark; and proactively any time you are about to write a new on-chain instruction handler in a Rust Solana program, even if the user didn't ask for optimization explicitly. Do NOT use for frontend, off-chain client code, non-Solana Rust, deployment scripts, conceptual/comparative questions about CPIs or compute costs that aren't about actual program code, or security-only audits that don't mention performance/CU (use the kit's security skills for those).
license: MIT
compatibility: Requires file access to a Rust Solana program (Anchor or Pinocchio). Standalone-usable, but designed to pair with solana-ai-kit's /profile-cu and /benchmark commands (for measuring the actual before/after CU delta) and its solana-qa-engineer agent (for verifying nothing load-bearing was cut).
metadata:
  version: 0.1.0
  category: solana-dev
  tags: [solana, anchor, pinocchio, compute-units, performance, rust]
---

# Solana CU Minimalism

## Why this matters

Code that compiles and passes tests can still burn far more compute units than it needs to. The instincts that make code "look careful" in most languages — re-validating things that are already validated, reaching for `Vec`/`String` by default, making one cross-program call per loop iteration, logging liberally — are exactly the habits that are expensive on Solana's compute budget. This isn't a style preference; on Solana it's the difference between an instruction that lands and one that fails with `ComputeBudgetExceeded`.

This skill is a checklist to run while writing or reviewing an instruction handler — not a separate audit pass bolted on afterward.

## Critical: this is about removing redundant cost, never about removing safety

Before anything else: account-ownership checks, signer checks, arithmetic overflow checks, and PDA/seed validation are never on the table for removal. If a rung below looks like it would cut one of those to save CU, skip that rung. The goal is removing *redundant or wasteful* cost, not removing *correctness*.

## The ladder

Work down this list before considering a handler done. Stop at the first rung that doesn't apply — don't force every rung onto every handler.

1. **Trust your declarative constraints.** If you're using Anchor's `#[account(...)]` constraints (`has_one`, `constraint =`, `owner =`, etc.), don't also hand-write the same check again in the handler body. The constraint already compiles to that check; a duplicate costs CU twice for zero added safety.
2. **Deserialize each account once.** Read an account's data into a struct or reference a single time per instruction. Re-borrowing or re-deserializing the same account later in the same handler is wasted CU for data you already have in hand.
3. **Prefer fixed-size / zero-copy over heap allocation in hot paths.** `Vec<T>` and `String` involve heap allocation and dynamic Borsh (de)serialization. Where the size is known and bounded, a fixed-size array or a `#[account(zero_copy)]` struct avoids that cost — and avoids exhausting the default heap entirely on data-heavy instructions.
4. **Minimize the number of CPIs, not just their size.** Every cross-program invocation carries fixed overhead on top of whatever the called program does. If a loop is calling another program once per iteration, look for a batched form of that call before accepting "one CPI per item" as final.
5. **Keep logging out of hot paths.** `msg!`/`sol_log` calls are not free. They're fine for one-time errors or debug builds, but they should never sit inside a loop, and should usually be stripped from the path that runs on every successful call once the handler is verified working.
6. **Push pure computation off-chain where trust allows it.** If something can be computed off-chain and verified on-chain cheaply (e.g., a Merkle proof, a sort done client-side and merely checked), do that instead of recomputing it on-chain. Only compute on-chain what must be trustlessly recomputed there.
7. **If none of the above apply, stop.** A handler that's already minimal doesn't need invented changes to look like work was done. Say so plainly.

## Workflow

1. Read the surrounding instruction and account context before changing anything — the ladder runs *after* you understand the data flow, not instead of it.
2. Write or modify the handler normally, then walk it down the ladder above.
3. If the host environment has a CU profiling command available (e.g. solana-ai-kit's `/profile-cu` or `/benchmark`), run it before and after your change and report the actual CU delta — don't just claim a saving, measure it.
4. If no profiling command is available, say explicitly which rungs you applied and why, so the user (or `solana-qa-engineer`, if present) can verify independently rather than taking the claim on faith.
5. Never trade a correctness or security check for a CU saving. If you're unsure whether something is redundant or load-bearing, read `references/compute-budget-basics.md` before deciding — and when still unsure, leave it in and say why.

## Examples

**Example 1 — redundant manual check on top of an Anchor constraint**

Before:
```rust
#[account(has_one = authority)]
pub vault: Account<'info, Vault>,
...
// inside the handler body
if ctx.accounts.vault.authority != ctx.accounts.authority.key() {
    return Err(ErrorCode::Unauthorized.into());
}
```
After:
```rust
#[account(has_one = authority)]
pub vault: Account<'info, Vault>,
// the has_one constraint already enforces this — no handler-body check needed
```
Why: `has_one` already performs this exact comparison during account validation, before the handler body runs. The manual check duplicates it for no added safety.

**Example 2 — heap-allocated list where the size is bounded and known**

Before:
```rust
#[account]
pub struct Pool {
    pub participants: Vec<Pubkey>, // grows unbounded, Borsh-serialized each write
}
```
After:
```rust
#[account(zero_copy)]
pub struct Pool {
    pub participants: [Pubkey; MAX_PARTICIPANTS], // fixed size, no heap, no realloc
    pub participant_count: u32,
}
```
Why: if the pool has a known maximum size, a fixed array avoids heap allocation, avoids the cost of re-serializing a growing `Vec` on every write, and avoids needing account reallocation logic entirely.

## Troubleshooting

**"There's no Solana program in context."** Don't apply this skill speculatively to non-Solana Rust or to frontend code — say it doesn't apply rather than guessing.

**"The handler already follows the ladder."** Say so. Don't manufacture changes to appear productive; a clean bill of health is a valid and useful answer.

**"Applying a rung would require cutting a validation check."** Don't. Stop at that rung, leave the check in, and tell the user which check you preserved and why it's load-bearing rather than redundant.

## References

- `references/cpi-and-account-patterns.md` — deeper patterns for batching CPIs and structuring zero-copy accounts
- `references/compute-budget-basics.md` — how to tell redundant validation from load-bearing validation, and where to verify current compute-budget limits (these change between Solana versions, so this skill points you to check rather than hard-coding numbers that may be stale)
