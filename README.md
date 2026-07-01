# solana-oracle-guard-skill

**Oracle price safety for Solana programs** — the trust layer that runs after you call the Pyth or Switchboard SDK and before you act on the value.

---

## The problem this solves

Every major Solana oracle skill (`pyth-skill`, `switchboard-skill`, the official ones on solana.com/skills) teaches you **how to call the SDK**. None of them tell you what to verify about the value once you have it. That gap is where most oracle-related exploits live.

The five questions your program must answer before trusting a price:

1. **Is this the oracle account I expect?** — Account substitution attack: attacker passes a fake account with a price they control.
2. **Is this price recent enough for this operation?** — Stale feed attack: validator congestion caused the feed to lag; you act on yesterday's price.
3. **Is the feed in a valid state?** — Status check: Pyth feeds have `Unknown`, `Halted`, and `Auction` states that are not `Trading`.
4. **How wide is the price spread?** — Confidence interval: market uncertainty at the moment of the read. Wide spread on a liquidation path = wrong liquidations.
5. **Did the price move too fast?** — Velocity / manipulation check: 35% price move in one slot is a Mango-Markets-style red flag.

This skill provides production-ready patterns for each gate, for both Pyth and Switchboard, in Rust (on-chain) and TypeScript (client-side).

---

## What's included

```
solana-oracle-guard-skill/
├── skill/
│   ├── SKILL.md          # Entry point — five-gate model, routing table, thresholds
│   ├── staleness.md      # Freshness gates for Pyth + Switchboard
│   ├── confidence.md     # Asymmetric conf bounding + exponent reconciliation
│   ├── manipulation.md   # Velocity checks, liquidation path hardening, quorum
│   ├── cross-feed.md     # Pyth ↔ Switchboard reconciliation
│   ├── account-safety.md # Account substitution defense
│   └── incidents.md      # Mango Markets, Nirvana Finance, Solend depeg — what failed
├── agents/
│   └── oracle-auditor.md # Structured audit protocol + report format
├── commands/
│   ├── audit-oracle.md   # /audit-oracle slash command
│   └── check-feed-health.md # /check-feed-health slash command
├── rules/
│   └── oracle-safety-rules.md # Always-active code review rules
├── install.sh
├── LICENSE               # MIT
└── README.md
```

---

## SDK versions covered

- `@pythnetwork/pyth-solana-receiver-sdk` **v2.0.0**
- `switchboard-on-demand` **v0.13.0**
- Anchor **0.31.x**
- `@solana/kit` (TypeScript client)

---

## Install

```bash
# One-liner
curl -fsSL https://raw.githubusercontent.com/smilewithkhushi/skill-bounty/main/install.sh | bash

# Or clone and run
git clone https://github.com/smilewithkhushi/skill-bounty
cd skill-bounty
./install.sh
```

Add to your `CLAUDE.md`:
```
When working with Pyth or Switchboard oracle feeds:
Read ~/.claude/skills/solana-oracle-guard-skill/skill/SKILL.md
```

---

## Relationship to existing skills

| Skill | What it does | This skill |
|---|---|---|
| `pyth-skill` | How to call Pyth SDK, subscribe to feeds | Not covered here |
| `switchboard-skill` | How to call Switchboard on-demand, VRF | Not covered here |
| **`solana-oracle-guard-skill`** | **What to verify after the call, before acting** | ← here |

These are complementary, not competing. Use `pyth-skill` to integrate the feed; use this skill to harden the integration.

---

## Real incidents prevented

| Incident | Loss | Gate that would have stopped it |
|---|---|---|
| Mango Markets (Oct 2022) | ~$114M | Velocity check + cross-feed reconciliation |
| Nirvana Finance (Jul 2022) | ~$3.5M | Velocity check + external oracle requirement |
| Solend USDC depeg (Mar 2023) | Cascading liquidations | Confidence interval halt + velocity limit on stablecoin |

Full analysis: `skill/incidents.md`

---

## License

MIT
