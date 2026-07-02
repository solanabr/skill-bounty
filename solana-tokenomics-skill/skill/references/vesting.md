# Vesting Schedules & Cliff Design

## Key concepts

- **Cliff**: Period where zero tokens unlock. Protects against early dumping.
- **Linear vesting**: Tokens unlock daily/monthly in equal amounts after cliff.
- **Milestone vesting**: Unlocks tied to protocol KPIs (TVL, users, revenue).
- **TGE unlock**: % unlocked immediately at Token Generation Event.

## 2026 standard schedules by stakeholder

### Team & Founders
- TGE unlock: 0%
- Cliff: 12 months (non-negotiable — anything less is a red flag to investors)
- Vest: 36–48 months linear after cliff
- **Why**: Aligns long-term incentives, signals commitment

### Seed / Strategic Investors
- TGE unlock: 0%
- Cliff: 6–12 months
- Vest: 18–30 months linear
- **Why**: Prevents immediate post-listing dump

### Ecosystem / Grants
- TGE unlock: 5–10% (for initial grants)
- Vest: 36–48 months, milestone-gated preferred
- **Why**: Funds ecosystem builders without flooding supply

### Community / Airdrop
- TGE unlock: 100% (airdrops are typically immediate)
- **Why**: Airdrop recipients expect liquidity — locked airdrops kill engagement

### Treasury
- TGE unlock: 0%
- Releases: Governance-voted, typically quarterly tranches
- **Why**: DAO controls the pace — prevents centralized dumping

## Unlock event risk scoring

Score each unlock event by: (tokens unlocking ÷ circulating supply) × 100

| Score | Risk Level | Action |
|---|---|---|
| < 5% | Low | No intervention needed |
| 5–15% | Medium | Communicate publicly, ensure liquidity depth |
| > 15% | High | Redesign vesting or stagger the cliff |
| > 25% | Critical | Major redesign required |

## Common mistakes

- Team cliff < 12 months (investor dealbreaker in 2026)
- All investor cliffs expiring same month (coordinated dump risk)
- No staggering between investor tranches (seed vs. strategic same date)
- Ecosystem tokens fully unlocked at TGE (no incentive to stay engaged)

## Streamflow integration note

See `references/streamflow.md` for converting this schedule to on-chain config.