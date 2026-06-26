---
title: Token Vesting & Lock Mechanisms
description: On-chain vesting patterns for team and investor allocations. Cliff, linear, and milestone-based schedules that are publicly verifiable before TGE.
---

# Token Vesting & Lock Mechanisms

## Core Risk

Unlocked team or investor allocations allow large holders to sell immediately post-launch, collapsing token price and exiting at retail's expense. Off-chain promises to lock tokens are unenforceable — only on-chain vesting contracts are trustworthy.

---

## Vesting Account Structure

```rust
#[account]
pub struct VestingAccount {
    pub beneficiary: Pubkey,
    pub mint: Pubkey,
    pub vault: Pubkey,              // token account holding locked tokens
    pub total_amount: u64,
    pub released_amount: u64,
    pub start_timestamp: i64,
    pub cliff_seconds: i64,         // 0 = no cliff
    pub duration_seconds: i64,      // total vesting period
    pub is_revocable: bool,         // only true for employee grants, never investor/team
    pub revoked: bool,
    pub bump: u8,
}

// Seeds: [b"vesting", mint.key(), beneficiary.key()]
// Makes each vesting schedule publicly discoverable by anyone
// who knows the beneficiary address and token mint.
```

---

## Initialize Vesting Schedule

```rust
pub fn initialize_vesting(
    ctx: Context<InitializeVesting>,
    total_amount: u64,
    start_timestamp: i64,
    cliff_seconds: i64,
    duration_seconds: i64,
    is_revocable: bool,
) -> Result<()> {
    require!(duration_seconds > 0, ErrorCode::InvalidDuration);
    require!(total_amount > 0, ErrorCode::InvalidAmount);
    require!(
        cliff_seconds <= duration_seconds,
        ErrorCode::CliffExceedsDuration
    );

    // Typical mainnet schedules:
    // Team:      12-month cliff, 36-month total (cliff=31_557_600s, duration=94_672_800s)
    // Investors:  6-month cliff, 24-month total (cliff=15_778_800s, duration=63_115_200s)
    // Advisors:   3-month cliff, 12-month total

    let vesting = &mut ctx.accounts.vesting_account;
    vesting.beneficiary = ctx.accounts.beneficiary.key();
    vesting.mint = ctx.accounts.mint.key();
    vesting.vault = ctx.accounts.vault.key();
    vesting.total_amount = total_amount;
    vesting.released_amount = 0;
    vesting.start_timestamp = start_timestamp;
    vesting.cliff_seconds = cliff_seconds;
    vesting.duration_seconds = duration_seconds;
    vesting.is_revocable = is_revocable;
    vesting.revoked = false;

    // Transfer tokens into the vault PDA (locked)
    token::transfer(
        CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.funder_token_account.to_account_info(),
                to: ctx.accounts.vault.to_account_info(),
                authority: ctx.accounts.funder.to_account_info(),
            },
        ),
        total_amount,
    )?;

    emit!(VestingInitialized {
        beneficiary: vesting.beneficiary,
        total_amount,
        cliff_seconds,
        duration_seconds,
        start_timestamp,
    });

    Ok(())
}
```

---

## Release (Linear Vesting)

```rust
pub fn release(ctx: Context<Release>) -> Result<()> {
    let vesting = &mut ctx.accounts.vesting_account;

    require!(!vesting.revoked, ErrorCode::VestingRevoked);

    let now = Clock::get()?.unix_timestamp;
    let elapsed = now.saturating_sub(vesting.start_timestamp);

    // Cliff not yet reached
    require!(
        elapsed >= vesting.cliff_seconds,
        ErrorCode::CliffNotReached
    );

    // Calculate vested amount (linear after cliff)
    let vested = if elapsed >= vesting.duration_seconds {
        vesting.total_amount
    } else {
        (vesting.total_amount as u128)
            .checked_mul(elapsed as u128)
            .unwrap()
            .checked_div(vesting.duration_seconds as u128)
            .unwrap() as u64
    };

    let releasable = vested.saturating_sub(vesting.released_amount);
    require!(releasable > 0, ErrorCode::NothingToRelease);

    vesting.released_amount = vesting
        .released_amount
        .checked_add(releasable)
        .ok_or(ErrorCode::MathOverflow)?;

    // Transfer from vault PDA to beneficiary
    let mint_key = vesting.mint;
    let beneficiary_key = vesting.beneficiary;
    let seeds = &[
        b"vesting",
        mint_key.as_ref(),
        beneficiary_key.as_ref(),
        &[vesting.bump],
    ];
    token::transfer(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.vault.to_account_info(),
                to: ctx.accounts.beneficiary_token_account.to_account_info(),
                authority: ctx.accounts.vesting_account.to_account_info(),
            },
            &[seeds],
        ),
        releasable,
    )?;

    emit!(TokensReleased {
        beneficiary: vesting.beneficiary,
        amount: releasable,
        released_at: now,
        total_released: vesting.released_amount,
    });

    Ok(())
}
```

---

## Revocation (Employee Grants Only)

```rust
// Never allow revocation for public investor or team allocations.
// Only valid for employee unvested grants where the company retains
// the right to claw back unvested tokens upon termination.

pub fn revoke(ctx: Context<Revoke>) -> Result<()> {
    let vesting = &mut ctx.accounts.vesting_account;

    require!(vesting.is_revocable, ErrorCode::VestingNotRevocable);
    require!(!vesting.revoked, ErrorCode::AlreadyRevoked);

    let now = Clock::get()?.unix_timestamp;
    let elapsed = now.saturating_sub(vesting.start_timestamp);

    // Calculate already-vested portion — beneficiary keeps this
    let vested = if elapsed >= vesting.duration_seconds {
        vesting.total_amount
    } else if elapsed < vesting.cliff_seconds {
        0u64
    } else {
        (vesting.total_amount as u128)
            .checked_mul(elapsed as u128)
            .unwrap()
            .checked_div(vesting.duration_seconds as u128)
            .unwrap() as u64
    };

    let clawback_amount = vesting.total_amount
        .saturating_sub(vested)
        .saturating_sub(vesting.released_amount);

    vesting.revoked = true;

    // Return unvested tokens to the revoking authority
    // ... CPI transfer clawback_amount from vault to authority_token_account

    emit!(VestingRevoked {
        beneficiary: vesting.beneficiary,
        clawback_amount,
        revoked_at: now,
    });

    Ok(())
}
```

---

## Checklist

- [ ] Team and investor allocations are in on-chain vesting contracts at launch, not wallets
- [ ] Cliff and vesting duration are encoded in account state, not off-chain docs
- [ ] Vesting schedules are publicly verifiable on-chain before TGE
- [ ] No instruction allows a beneficiary to modify their own schedule
- [ ] `is_revocable = false` for all public/investor allocations
- [ ] Token supply, allocation breakdown, and unlock schedule documented and verifiable on-chain
- [ ] Vesting account seeds include beneficiary + mint — discoverable by anyone
