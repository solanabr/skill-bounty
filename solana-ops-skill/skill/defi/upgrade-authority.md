---
title: Upgrade Authority & Program Immutability
description: How to handle program upgrade authority responsibly — from single-key risk to multisig governance to full immutability.
---

# Upgrade Authority & Program Immutability

## Core Risk

A deployed program with an active upgrade authority can be silently replaced at any time by the authority holder. Users interacting with the program are trusting whoever holds that key — not the audited code. A compromised deployer key makes every audit worthless.

---

## Checking Current Upgrade Authority

```bash
# Check who controls a program
solana program show <PROGRAM_ID>

# Output includes:
# Authority: <PUBKEY or "none" if frozen>
# Last Deployed In Slot: ...
# Data Length: ...
```

---

## The Upgrade Authority Spectrum

```
Most Trusted                                              Least Trusted
─────────────────────────────────────────────────────────────────────
  Frozen (--final)  →  DAO Governance  →  Multisig  →  Single EOA
```

Choose your position based on protocol maturity and user expectations. For any protocol holding significant TVL, single EOA upgrade authority is unacceptable.

---

## Option A: Freeze Program (Maximum Trust)

Irreversible. Use when the protocol is mature and upgrades are not expected.

```bash
# This cannot be undone — verify everything before running
solana program set-upgrade-authority <PROGRAM_ID> --final

# Verify it worked
solana program show <PROGRAM_ID>
# Authority: none  ← confirms frozen
```

**When to choose this:** Battle-tested protocol, no anticipated changes, maximum user trust required.

---

## Option B: Transfer to Squads Multisig (Recommended for Upgradeable Protocols)

```bash
# Transfer upgrade authority to a Squads vault address
solana program set-upgrade-authority <PROGRAM_ID> \
  --new-upgrade-authority <SQUADS_VAULT_PUBKEY>

# Verify
solana program show <PROGRAM_ID>
# Authority: <SQUADS_VAULT_PUBKEY>
```

All future upgrades now require M-of-N signatures from your multisig. This means:
- No single compromised key can deploy malicious code
- Upgrade proposals are transparent and can be reviewed before execution
- Team members can individually oppose an upgrade

**Minimum config for mainnet:** 3-of-5 multisig with keyholders on different devices.

---

## Option C: On-Chain Upgrade Governance (DAO-Controlled)

For fully decentralized protocols, use an on-chain governance system where token holders vote on upgrades.

```rust
// Pattern: queue upgrade hash → governance vote → execute after timelock

#[account]
pub struct PendingUpgrade {
    pub new_program_data_hash: [u8; 32],  // sha256 of new BPF bytecode
    pub proposed_by: Pubkey,
    pub proposal_slot: u64,
    pub executable_after: i64,            // timelock
    pub vote_count_for: u64,
    pub vote_count_against: u64,
    pub executed: bool,
    pub bump: u8,
}

pub fn propose_upgrade(
    ctx: Context<ProposeUpgrade>,
    new_program_data_hash: [u8; 32],
) -> Result<()> {
    let proposal = &mut ctx.accounts.pending_upgrade;
    proposal.new_program_data_hash = new_program_data_hash;
    proposal.proposed_by = ctx.accounts.proposer.key();
    proposal.proposal_slot = Clock::get()?.slot;
    proposal.executable_after = Clock::get()?.unix_timestamp + UPGRADE_TIMELOCK_SECONDS;
    proposal.executed = false;

    emit!(UpgradeProposed {
        proposed_by: proposal.proposed_by,
        hash: new_program_data_hash,
        executable_after: proposal.executable_after,
    });

    Ok(())
}
```

---

## Audit Integrity: Ensuring Deployed Code Matches Audited Code

An audit is only valid if the deployed bytecode matches what was audited. Publish this verification alongside your audit report.

```bash
# Get the hash of currently deployed program data
solana program dump <PROGRAM_ID> deployed.so
sha256sum deployed.so

# Compare against your compiled artifact
anchor build
sha256sum target/deploy/<program_name>.so

# They should match. If not — the deployed code was changed after the audit.
```

**In your documentation, always publish:**
- Audit report link
- Git commit hash that was audited
- Deployed program ID
- SHA256 of deployed bytecode at time of audit

---

## Checklist

- [ ] Upgrade authority is documented and verifiable on-chain before mainnet launch
- [ ] No single EOA holds unrestricted upgrade authority on mainnet
- [ ] Upgrade authority is either: frozen, transferred to multisig, or governed by on-chain DAO
- [ ] Audit report includes the deployed program ID and bytecode hash
- [ ] Users can independently verify deployed bytecode matches audited code
- [ ] Upgrade timelock (if upgradeable) is ≥ 48h to give users time to exit
- [ ] Upgrade authority address is published in protocol docs
