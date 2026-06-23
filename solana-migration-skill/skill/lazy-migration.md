# Lazy (Zero-Downtime) Migration

> **Load this file when**: The user has a large number of accounts (100k+), wants zero-downtime migration, wants users to pay their own realloc rent, or asks about "version field" or "on-demand migration" patterns.

---

## 1. When to Use Lazy Migration

| Scenario | Recommendation |
|---|---|
| > 100k–500k accounts | ✅ Strongly prefer lazy |
| Gradual rollout acceptable | ✅ Lazy is perfect |
| Users should pay their own rent increase | ✅ Lazy only option |
| New fields needed before user interacts | ❌ Lazy won't populate until interaction |
| Immediate safety fix / protocol breaking change | ❌ Lazy too slow — use eager |
| Rollout risk tolerance is low | ✅ Lazy — no bulk tx to go wrong |

---

## 2. Core Pattern: Version Field

Add a `version: u8` field to your account struct. Every instruction that touches the account checks the version and runs migration logic if needed before proceeding.

### Decision Matrix

| Current Version | Action |
|---|---|
| `0` | Run migration logic v0→v1, set `version = 1` |
| `1` | Run migration logic v1→v2, set `version = 2` |
| Current version | Proceed normally |

This pattern composes cleanly for multi-version chains.

---

## 3. Anchor Program Implementation

### Step 1: Update the account struct

```rust
use anchor_lang::prelude::*;

#[account]
pub struct UserState {
    pub owner: Pubkey,       // 32 — v0: exists
    pub balance: u64,        // 8  — v0: exists
    pub last_active: i64,    // 8  — v1: NEW (was not in v0 layout on-chain)
    pub tier: u8,            // 1  — v1: NEW
    pub version: u8,         // 1  — v0: MUST add at end to preserve offsets of existing fields
    pub bump: u8,            // 1  — v0: exists
}

impl UserState {
    // v0 size (without new fields): 8 + 32 + 8 + 1 = 49
    pub const SPACE_V0: usize = 8 + 32 + 8 + 1;
    // v1 size (with new fields): 8 + 32 + 8 + 8 + 1 + 1 + 1 = 59
    pub const SPACE_V1: usize = 8 + 32 + 8 + 8 + 1 + 1 + 1;
}
```

> **Critical ordering rule**: Always append new fields to the END of the struct. Inserting fields in the middle shifts all subsequent field offsets, corrupting existing on-chain data.

### Step 2: Add a migration guard function

```rust
/// Runs in-place migration if the account is on an old version.
/// Returns the current (post-migration) version.
pub fn migrate_if_needed<'info>(
    user_state: &mut Account<'info, UserState>,
    payer: &mut Signer<'info>,
    system_program: &Program<'info, System>,
) -> Result<()> {
    match user_state.version {
        0 => migrate_v0_to_v1(user_state, payer, system_program)?,
        _ => {} // Already current
    }
    Ok(())
}

fn migrate_v0_to_v1<'info>(
    user_state: &mut Account<'info, UserState>,
    _payer: &mut Signer<'info>,
    _system_program: &Program<'info, System>,
) -> Result<()> {
    // The realloc constraint on the instruction context handles resizing.
    // Here we just initialize the new fields.
    user_state.last_active = Clock::get()?.unix_timestamp;
    user_state.tier = 0;
    user_state.version = 1;

    msg!("UserState migrated: v0 → v1");
    Ok(())
}
```

### Step 3: Use the `realloc` constraint on every instruction

Every instruction that might encounter an old-version account needs the `realloc` constraint so Anchor can resize it when migration triggers:

```rust
#[derive(Accounts)]
pub struct Deposit<'info> {
    #[account(
        mut,
        // Realloc to the new (v1) size, paying from `payer`
        realloc = UserState::SPACE_V1,
        realloc::payer = payer,
        realloc::zero = false,
        has_one = owner,
    )]
    pub user_state: Account<'info, UserState>,

    pub owner: Signer<'info>,

    #[account(mut)]
    pub payer: Signer<'info>,

    pub system_program: Program<'info, System>,
}

pub fn deposit(ctx: Context<Deposit>, amount: u64) -> Result<()> {
    // 🔑 Always run migration guard FIRST, before any business logic
    migrate_if_needed(
        &mut ctx.accounts.user_state,
        &mut ctx.accounts.payer,
        &ctx.accounts.system_program,
    )?;

    // Business logic proceeds normally
    let state = &mut ctx.accounts.user_state;
    state.balance = state.balance.checked_add(amount).ok_or(ErrorCode::Overflow)?;
    state.last_active = Clock::get()?.unix_timestamp;

    Ok(())
}
```

> **Why `realloc::zero = false`?** When a v0 account is encountered, it's smaller than `SPACE_V1`. Anchor will extend it. `zero = false` means the new bytes are uninitialized — which is fine because `migrate_v0_to_v1` explicitly sets them. `zero = true` would zero ALL bytes including the existing owner and balance — catastrophic.

---

## 4. Multi-Version Migration Chains

For programs that go through multiple upgrades:

```rust
pub fn migrate_if_needed<'info>(
    user_state: &mut Account<'info, UserState>,
    payer: &mut Signer<'info>,
    system_program: &Program<'info, System>,
) -> Result<()> {
    // Chain: run migrations sequentially until current
    if user_state.version < 1 {
        migrate_v0_to_v1(user_state)?;
    }
    if user_state.version < 2 {
        migrate_v1_to_v2(user_state)?;
    }
    // Add future versions here
    Ok(())
}

fn migrate_v0_to_v1(state: &mut UserState) -> Result<()> {
    state.last_active = Clock::get()?.unix_timestamp;
    state.tier = 0;
    state.version = 1;
    Ok(())
}

fn migrate_v1_to_v2(state: &mut UserState) -> Result<()> {
    // v2 added: `referrer: Option<Pubkey>` — initialize to None
    // Note: realloc must now target SPACE_V2 in the accounts constraint
    state.referrer = None;
    state.version = 2;
    Ok(())
}
```

### Account space for v2

```rust
impl UserState {
    pub const SPACE_V2: usize = UserState::SPACE_V1 + 1 + 32; // Option<Pubkey> = 1 + 32
}

// In the accounts struct, always realloc to the LATEST version:
#[account(
    mut,
    realloc = UserState::SPACE_V2, // Always target latest
    realloc::payer = payer,
    realloc::zero = false,
)]
pub user_state: Account<'info, UserState>,
```

This means a v0 account jumping straight to v2 gets resized in one transaction and both migration functions run in sequence.

---

## 5. Zero-Copy Accounts (`AccountLoader`)

For large accounts using `#[account(zero_copy)]`, lazy migration is more complex:

```rust
use anchor_lang::prelude::*;

#[account(zero_copy)]
#[repr(C)]
pub struct LargeGameState {
    pub version: u8,          // MUST be first field for easy version check
    pub _padding: [u8; 7],    // Alignment padding
    pub owner: [u8; 32],
    pub scores: [u64; 1024],
    // v1: new field
    pub achievements: [u64; 128],
}

// With zero-copy, you use AccountLoader<'info, LargeGameState>
// and call load_mut() to get a writable ref:
pub fn game_action(ctx: Context<GameAction>) -> Result<()> {
    let mut state = ctx.accounts.game_state.load_mut()?;

    if state.version == 0 {
        // Initialize v1 fields
        state.achievements = [0u64; 128];
        state.version = 1;
    }

    // Proceed with game logic...
    Ok(())
}
```

> **Note**: `AccountLoader` does NOT support the `realloc` constraint — you must manually handle resizing for zero-copy accounts via a separate resize instruction.

---

## 6. Lazy Migration vs Eager: Final Decision Matrix

| Factor | Lazy | Eager |
|---|---|---|
| Accounts on mainnet | > 100k | < 100k |
| Downtime tolerance | Zero | Some OK |
| Rent responsibility | User | Protocol/team |
| New field availability | After first interaction | Immediate |
| Script complexity | Low (just deploy) | High (script + RPC) |
| Risk during migration | Very low | Medium |
| Time to full migration | Weeks/months | Hours |

> **See also**: [eager-migration.md](eager-migration.md) for the batch approach, [testing.md](testing.md) for how to test lazy migration in LiteSVM.
