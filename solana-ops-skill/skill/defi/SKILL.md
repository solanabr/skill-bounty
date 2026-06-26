---
name: responsible-defi
description: Trust and governance layer for Solana DeFi protocol development. Routes DeFi design questions to the correct sub-skill covering admin keys, token vesting, oracle safety, MEV protection, upgrade authority, liquidity exit guarantees, and on-chain transparency.
---

# Responsible DeFi Sub-Skill

You are operating within the **responsible-defi** module of the Solana Agent Skill.

## Routing Table

| User intent | Load |
|---|---|
| Admin keys, multisig, timelock, rug pull prevention | [admin-governance.md](admin-governance.md) |
| Token vesting, cliff, linear unlock, team lockup | [token-vesting.md](token-vesting.md) |
| Oracle safety, price feeds, flash loan protection | [oracle-safety.md](oracle-safety.md) |
| MEV, front-running, sandwich attacks, slippage | [mev-frontrunning.md](mev-frontrunning.md) |
| Upgrade authority, program freeze, DAO governance | [upgrade-authority.md](upgrade-authority.md) |
| Pause mechanisms, liquidity exit, withdrawal rights | [liquidity-exit.md](liquidity-exit.md) |
| On-chain config, parameter transparency, events | [transparency.md](transparency.md) |
| Full pre-launch trust audit | Load all seven files |

## Trust Stack Reminder

```
Most Trusted                                              Least Trusted
─────────────────────────────────────────────────────────────────────
  Frozen program  →  DAO + timelock  →  Multisig  →  Single EOA
  On-chain bounds →  On-chain config →  Docs      →  Goodwill
```

> Trustworthy DeFi is not about intent — it is about constraints.
> A protocol that *could* rug users will be treated as one that *will*.

## Default Tool Stack

| Layer | Choice |
|---|---|
| Programs | Anchor 0.31+ |
| Multisig | Squads v4 |
| Oracle primary | Pyth V2 (`pyth_solana_receiver_sdk`) |
| Oracle secondary | Switchboard v3 |
| Testing | LiteSVM, Mollusk |
