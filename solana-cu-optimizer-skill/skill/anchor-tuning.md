# Anchor-Specific CU Tuning

> Read when: the program is Anchor (`anchor-lang` **1.1.2**) and you want CU wins without
> leaving the framework. For writing Anchor programs, delegate to
> [programs-anchor.md](../solana-dev/programs-anchor.md).

Anchor adds ergonomic account validation and (de)serialization that costs CU. These wins
keep you in Anchor; the last resort is leaving it ([pinocchio-port.md](pinocchio-port.md)).

## 1. Store and reuse the canonical bump

The most impactful Anchor win. Persist the bump in account state at init, then constrain
with it instead of re-searching:

```rust
#[account]
pub struct Vault {
    pub authority: Pubkey,
    pub bump: u8,           // store the canonical bump once
}

// init: capture the bump Anchor already found
#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(
        init, payer = authority, space = 8 + 32 + 1,
        seeds = [b"vault", authority.key().as_ref()], bump
    )]
    pub vault: Account<'info, Vault>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}
// in the handler: ctx.accounts.vault.bump = ctx.bumps.vault;

// later instructions: reuse it — no re-search (≈12,136 → ≈1,651 CU per derivation)
#[derive(Accounts)]
pub struct UseVault<'info> {
    #[account(
        seeds = [b"vault", authority.key().as_ref()],
        bump = vault.bump          // uses the stored bump (create_program_address path)
    )]
    pub vault: Account<'info, Vault>,
    pub authority: Signer<'info>,
}
```

## 2. Zero-copy for large accounts

`Account<'info, T>` deserializes the whole struct. For large state, use `zero_copy` +
`AccountLoader` to cast in place:

```rust
#[account(zero_copy)]
#[repr(C)]
pub struct BigState {
    pub entries: [Entry; 1024],
}

#[derive(Accounts)]
pub struct Update<'info> {
    #[account(mut)]
    pub state: AccountLoader<'info, BigState>,
}

pub fn update(ctx: Context<Update>) -> Result<()> {
    let mut state = ctx.accounts.state.load_mut()?;  // no full-struct copy
    state.entries[0].value = 1;
    Ok(())
}
```

Requires `#[repr(C)]` and `Pod`/`Zeroable`-compatible fields. Measure — only worthwhile for
genuinely large accounts.

## 3. `Box` large accounts to avoid stack pressure

Large `Account<'info, T>` can blow the SBF stack frame (and cost CU in moves). Boxing moves
the deserialized struct to the heap:

```rust
pub big: Box<Account<'info, BigState>>,
```

Use when you hit "Access violation"/stack-frame errors or when a struct is large but you do
not need zero-copy.

## 4. Trim `msg!` and use `#[inline(always)]`

Same as [patterns.md](patterns.md) #3 and #6 — gate logs behind a feature, inline tiny hot
helpers. Anchor's `require!`/error macros are cheap; manual `msg!` formatting is not.

## 5. Prefer `AccountInfo`/`UncheckedAccount` only with manual checks

Skipping Anchor's typed wrapper avoids its deserialize cost, but you must re-validate owner,
discriminator, and constraints by hand. **Never** trade Anchor's safety for CU silently —
if you drop a typed account, add explicit checks and note it in the security review
(delegate to [security.md](../solana-dev/security.md)).

## 6. Build-profile sanity

Always bench a **release** SBF build (`cargo build-sbf` is release by default). Debug
assertions and extra logging inflate CU and are not representative.

---

**Next:** if Anchor wins are exhausted on a hot path, evaluate a port in
[pinocchio-port.md](pinocchio-port.md).
