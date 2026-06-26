---
title: Admin Keys & Governance
description: Multisig, timelock, and DAO patterns for eliminating single points of failure in DeFi protocol administration.
---

# Admin Keys & Governance

## Core Risk

A deployer or admin keypair with unilateral power to drain funds, pause withdrawals, or redirect liquidity is both a single point of failure and a single point of trust. A compromised or malicious admin key is indistinguishable from a rug pull.

---

## Pattern 1: Multisig via Squads

All privileged instructions that move protocol-owned funds or change critical parameters must require M-of-N signatures via Squads Protocol.

```rust
// Program-side: validate that the caller is the Squads vault PDA, not an EOA
use squads_multisig_program::state::multisig::Multisig;

#[derive(Accounts)]
pub struct AdminAction<'info> {
    // The Squads vault PDA is the authority — not a personal keypair
    #[account(
        constraint = multisig_vault.key() == config.admin_authority
            @ ErrorCode::UnauthorizedAdmin
    )]
    pub multisig_vault: AccountInfo<'info>,
    pub multisig_signer: Signer<'info>,

    #[account(mut)]
    pub config: Account<'info, ProtocolConfig>,
}
```

**What to gate behind multisig:**
- Moving protocol-owned liquidity
- Changing fee recipients
- Pausing or halting user withdrawals
- Upgrading program logic
- Changing oracle sources

---

## Pattern 2: Timelock for High-Impact Actions

Queue admin actions on-chain; enforce a mandatory delay before execution. This gives users time to exit if they disagree with a pending change.

```rust
pub const TIMELOCK_SECONDS: i64 = 172_800; // 48 hours minimum for mainnet

#[account]
pub struct PendingAdminAction {
    pub action_type: AdminActionType,
    pub payload: [u8; 64],          // serialized action data
    pub queued_at: i64,
    pub executable_after: i64,
    pub queued_by: Pubkey,
    pub executed: bool,
    pub bump: u8,
}

pub fn queue_admin_action(
    ctx: Context<QueueAction>,
    action_type: AdminActionType,
    payload: [u8; 64],
) -> Result<()> {
    let action = &mut ctx.accounts.pending_action;
    let now = Clock::get()?.unix_timestamp;

    action.action_type = action_type;
    action.payload = payload;
    action.queued_at = now;
    action.executable_after = now + TIMELOCK_SECONDS;
    action.queued_by = ctx.accounts.authority.key();
    action.executed = false;

    emit!(AdminActionQueued {
        action_type,
        queued_at: now,
        executable_after: action.executable_after,
        queued_by: action.queued_by,
    });

    Ok(())
}

pub fn execute_admin_action(ctx: Context<ExecuteAction>) -> Result<()> {
    let action = &mut ctx.accounts.pending_action;
    let now = Clock::get()?.unix_timestamp;

    require!(!action.executed, ErrorCode::AlreadyExecuted);
    require!(
        now >= action.executable_after,
        ErrorCode::TimelockNotExpired
    );

    action.executed = true;

    // dispatch based on action_type
    Ok(())
}

pub fn cancel_admin_action(ctx: Context<CancelAction>) -> Result<()> {
    // Allow multisig to cancel queued actions (e.g. if community rejects)
    let action = &mut ctx.accounts.pending_action;
    require!(!action.executed, ErrorCode::AlreadyExecuted);
    action.executed = true; // marks as consumed/cancelled

    emit!(AdminActionCancelled {
        action_type: action.action_type,
        cancelled_at: Clock::get()?.unix_timestamp,
    });

    Ok(())
}
```

---

## Pattern 3: On-Chain Parameter Bounds

Admin-settable parameters must have hard upper bounds encoded in the program — not just enforced by the admin's goodwill.

```rust
pub const MAX_PROTOCOL_FEE_BPS: u16 = 100;      // 1% hard cap
pub const MAX_WITHDRAWAL_FEE_BPS: u16 = 50;     // 0.5% hard cap
pub const MIN_TIMELOCK_SECONDS: i64 = 86_400;    // 24h minimum

pub fn update_fee(ctx: Context<UpdateFee>, new_fee_bps: u16) -> Result<()> {
    require!(
        new_fee_bps <= MAX_PROTOCOL_FEE_BPS,
        ErrorCode::FeeExceedsMaximum
    );
    ctx.accounts.config.protocol_fee_bps = new_fee_bps;
    Ok(())
}
```

---

## Checklist

- [ ] No single EOA holds unilateral power over protocol funds or parameters
- [ ] All privileged instructions require multisig (Squads) or DAO governance
- [ ] Any action that moves user funds is timelocked (≥ 24h devnet, ≥ 48h mainnet)
- [ ] Admin key rotation is itself a timelocked, multisig-gated operation
- [ ] All admin-settable parameters have hard upper bounds in program code
- [ ] Timelock duration is an on-chain constant, not an admin-settable value
- [ ] Events emitted for every queued and executed admin action
