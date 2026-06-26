---
title: Liquidity Exit & Withdrawal Guarantees
description: Patterns to ensure users can always exit. Symmetric pause mechanics, bounded withdrawal fees, and protection against asymmetric access.
---

# Liquidity Exit & Withdrawal Guarantees

## Core Risk

Protocols can implement mechanics that trap user liquidity — withdrawal fees, lockup periods, or pause mechanisms applied asymmetrically (admins can exit while users cannot). This is structurally identical to a rug pull, even if unintentional.

---

## The Asymmetry Trap

```
❌ Dangerous pattern:
   - Protocol has "emergency pause" for withdrawals
   - Pause is activated by admin (single key or multisig)
   - No time limit on pause duration
   - Admin-owned liquidity positions are not subject to the pause

✅ Required: symmetry
   - If users are paused, admin-controlled positions are paused too
   - OR: no pause mechanism exists at all (fully permissionless)
   - OR: pause is time-bounded on-chain and auto-expires
```

---

## Pattern 1: Bounded Withdrawal Fee

```rust
// Fee ceiling is a compile-time constant — cannot be changed by admin
pub const MAX_WITHDRAWAL_FEE_BPS: u16 = 50; // 0.5% hard cap

pub fn withdraw(ctx: Context<Withdraw>, amount: u64) -> Result<()> {
    let pool = &ctx.accounts.pool;

    // Enforce fee ceiling in the instruction, not just initialization
    // An admin can lower the fee, but never exceed the compile-time cap
    require!(
        pool.withdrawal_fee_bps <= MAX_WITHDRAWAL_FEE_BPS,
        ErrorCode::FeeExceedsMaximum
    );

    let fee = (amount as u128)
        .checked_mul(pool.withdrawal_fee_bps as u128)
        .unwrap()
        .checked_div(10_000)
        .unwrap() as u64;

    let net_amount = amount.checked_sub(fee).ok_or(ErrorCode::MathOverflow)?;

    // Transfer net amount to user
    // Transfer fee to fee_recipient (on-chain, not hardcoded)

    emit!(Withdrawal {
        user: ctx.accounts.user.key(),
        requested: amount,
        received: net_amount,
        fee,
        slot: Clock::get()?.slot,
    });

    Ok(())
}
```

---

## Pattern 2: Time-Bounded Pause with Symmetry Enforcement

If you need a pause mechanism (e.g. for emergency response), enforce these constraints:

```rust
pub const MAX_PAUSE_DURATION_SECONDS: i64 = 259_200; // 72 hours max

#[account]
pub struct ProtocolConfig {
    pub is_paused: bool,
    pub pause_expiry: i64,           // hard expiry — no indefinite pauses
    pub pause_applies_to_admin: bool, // must be true if pause exists
    // ...
}

pub fn emergency_pause(ctx: Context<EmergencyPause>) -> Result<()> {
    // Requires multisig — see admin-governance.md
    let config = &mut ctx.accounts.config;
    let now = Clock::get()?.unix_timestamp;

    config.is_paused = true;
    config.pause_expiry = now + MAX_PAUSE_DURATION_SECONDS;
    config.pause_applies_to_admin = true; // symmetry: admin also paused

    emit!(ProtocolPaused {
        paused_at: now,
        expires_at: config.pause_expiry,
    });

    Ok(())
}

pub fn withdraw(ctx: Context<Withdraw>, amount: u64) -> Result<()> {
    let config = &ctx.accounts.config;
    let now = Clock::get()?.unix_timestamp;

    if config.is_paused {
        // Auto-expire: if pause has naturally expired, allow withdrawals
        require!(
            now > config.pause_expiry,
            ErrorCode::WithdrawalsPaused
        );
        // Note: auto-expiry means no admin action needed to unpause
        // This prevents indefinite lockout
    }

    // ... proceed with withdrawal
    Ok(())
}
```

---

## Pattern 3: No Privileged Exit (Fully Permissionless Pools)

The strongest guarantee: no pause instruction exists at all. Admin cannot halt withdrawals even in an emergency. Best for mature, battle-tested AMM pools.

```rust
pub fn withdraw(ctx: Context<Withdraw>, amount: u64) -> Result<()> {
    // No pause check — withdrawals are always available
    // If there's a bug, users can always exit. That's the tradeoff.

    let lp_tokens_to_burn = calculate_lp_tokens(amount, &ctx.accounts.pool)?;

    // Burn LP tokens
    token::burn(/* ... */)?;

    // Transfer proportional assets to user
    // ...

    Ok(())
}
```

---

## Checklist

- [ ] Withdrawal fee is bounded by a compile-time constant, not an admin-settable value
- [ ] If a pause mechanism exists: it is time-bounded (≤ 72h) and auto-expires
- [ ] Pause mechanics are symmetric — admin-controlled positions are subject to the same pause
- [ ] No instruction exists that allows admin to withdraw while users are paused
- [ ] Withdrawal fee ceiling and pause rules are documented in protocol docs
- [ ] Users can always verify current pause status and expiry from on-chain state
