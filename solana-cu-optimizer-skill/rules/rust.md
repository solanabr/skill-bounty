---
globs:
  - "**/*.rs"
exclude:
  - "**/target/**"
---

# CU-Aware Rust Standards for Solana

These rules apply when editing Solana program Rust. They keep compute units low **without**
sacrificing safety. Optimize only what you have measured (see skill/measure.md).

## PDA Derivation

### ALWAYS reuse a known bump instead of re-searching

```rust
// BAD - searches bump 255->0 on every call (~12,136 CU)
let (pda, _bump) = Pubkey::find_program_address(&[b"vault", user.as_ref()], program_id);

// GOOD - reuse the canonical bump from account state (~1,651 CU)
let pda = Pubkey::create_program_address(&[b"vault", user.as_ref(), &[stored_bump]], program_id)?;
```

In Anchor, store the bump at init and constrain with `bump = account.bump` (skill/anchor-tuning.md).

## Arithmetic Safety (never trade for CU)

### ALWAYS use checked arithmetic

```rust
// BAD - can overflow/panic
let total = a + b;

// GOOD
let total = a.checked_add(b).ok_or(ErrorCode::Overflow)?;
```

Checked math is cheap. Removing it to save CU is never acceptable.

## Logging

### Gate hot-path logs behind a feature flag

```rust
// BAD - msg! costs base + per-byte CU on every call
msg!("processing user {}", user);

// GOOD - compiled out of release builds
#[cfg(feature = "debug-logs")]
msg!("processing user {}", user);

// Always keep error logs.
```

## Serialization

### Use zero-copy for large accounts

```rust
// BAD for large state - full Borsh copy in/out
pub state: Account<'info, BigState>,

// GOOD - cast in place, no full-struct copy
pub state: AccountLoader<'info, BigState>,   // BigState is #[account(zero_copy)] #[repr(C)]
```

Only for genuinely large accounts — measure; tiny accounts gain nothing.

## Allocation

### Avoid heap allocation in hot paths

```rust
// BAD - allocates each call
let key = format!("{}:{}", a, b);

// GOOD - compare bytes / write into a fixed buffer
```

## Safety is non-negotiable

### NEVER drop a check to save CU

```rust
// BAD - skips Anchor's owner/discriminator checks for speed, with nothing in their place
pub account: UncheckedAccount<'info>,

// GOOD - if you skip the typed wrapper, re-add the checks by hand
//   require_keys_eq!(*account.owner, crate::ID, ErrorCode::WrongOwner);
//   (verify discriminator / layout explicitly)
```

A faster instruction that drops an owner/signer/PDA check is a vulnerability, not an
optimization. Route such changes through solana-dev → security.md.

## Build Profile

### Bench release SBF builds only

```bash
cargo build-sbf            # release by default — representative CU
```

Never attribute CU from a debug build.

---

**Remember**: Measure before you change, change one thing at a time, and never trade a safety check for compute units.
