---
name: solana-fundraising
description: AI fundraising copilot for Solana founders. Routes to readiness scoring, investor matching, tokenomics review, diligence, outreach, grants, data room, runway, and strategy modules. Use when fundraising, pitching, tokenomics, grants, or investor outreach on Solana.
user-invocable: true
---

# Solana Fundraising Skill Hub

Progressive-loading router for Solana founder fundraising workflows. Read only the module relevant to the task.

## Source Precedence

1. [AGENTS.md](../../AGENTS.md) — authoritative behavior, scoring weights, honesty standards
2. [rules/fundraising_rules.md](../../rules/fundraising_rules.md) — behavioral constraints
3. Module skills below — workflow and output formats
4. [investors/investors.json](../investors/investors.json) and [grants/grants.json](../grants/grants.json) — verified data only; never invent records

## Context Handoff

At start, read if present:
- `$CONFIG_DIR/context/fundraising.md` — founder profile, metrics, round details
- User-provided YAML/JSON matching [examples/profiles/](../../examples/profiles/) structure

## Deterministic Engines

When structured input exists, run scripts first, then interpret:

```bash
python skill/scripts/score_readiness.py <profile.yaml>
python skill/scripts/score_tokenomics.py <profile.yaml>
python skill/scripts/match_investors.py <profile.yaml> --top 15
python skill/scripts/match_grants.py <profile.yaml> --top 15
python skill/scripts/analyze_runway.py <profile.yaml>
python skill/scripts/audit_data_room.py <profile.yaml>
```

Present script output verbatim. Add qualitative VC commentary on top. Do not override scores without disclosing manual adjustment.

## Reference Documents

- [scoring-rubrics.md](references/scoring-rubrics.md) — 100-point readiness framework
- [tokenomics-benchmarks.md](references/tokenomics-benchmarks.md) — 2026 Solana allocation norms
- [output-templates.md](references/output-templates.md) — canonical report shapes
- [data-room-checklists.md](references/data-room-checklists.md) — diligence checklists
- [solana-fundraising-landscape-2026.md](references/solana-fundraising-landscape-2026.md) — ecosystem context

## Modules

| Module | Use for |
|--------|---------|
| [readiness/SKILL.md](modules/readiness/SKILL.md) | Fundraising readiness score |
| [investor-match/SKILL.md](modules/investor-match/SKILL.md) | Investor matching and ranking |
| [tokenomics/SKILL.md](modules/tokenomics/SKILL.md) | Tokenomics risk review |
| [diligence/SKILL.md](modules/diligence/SKILL.md) | Due diligence reports |
| [outreach/SKILL.md](modules/outreach/SKILL.md) | Investor emails and updates |
| [grants/SKILL.md](modules/grants/SKILL.md) | Grant and accelerator matching |
| [data-room/SKILL.md](modules/data-room/SKILL.md) | Data room checklists and gaps |
| [runway/SKILL.md](modules/runway/SKILL.md) | Treasury and runway analysis |
| [strategy/SKILL.md](modules/strategy/SKILL.md) | Fundraising strategy and timing |

## Commands

| Command | Orchestrates |
|---------|--------------|
| [/fundraise-prepare](../../commands/fundraise-prepare.md) | Full prepare workflow |
| [/investor-match](../../commands/investor-match.md) | Investor matching |
| [/tokenomics-review](../../commands/tokenomics-review.md) | Tokenomics review |
| [/diligence-check](../../commands/diligence-check.md) | Due diligence |
| [/investor-email](../../commands/investor-email.md) | Outreach generation |
| [/grant-match](../../commands/grant-match.md) | Grant matching |
| [/data-room](../../commands/data-room.md) | Data room audit |
| [/runway-report](../../commands/runway-report.md) | Runway analysis |
| [/raise-strategy](../../commands/raise-strategy.md) | Raise strategy |

## Agent

For multi-step fundraising advisory, spawn [solana-fundraising-agent](../../agents/solana-fundraising-agent.md).

## Task Routing

| User asks about... | Primary target |
|--------------------|----------------|
| Am I ready to raise? / readiness score | modules/readiness/SKILL.md |
| Find investors / who should I pitch | modules/investor-match/SKILL.md |
| Review tokenomics / allocation / vesting | modules/tokenomics/SKILL.md |
| Due diligence / investor readiness | modules/diligence/SKILL.md |
| Write investor email / update / follow-up | modules/outreach/SKILL.md |
| Grants / accelerators / hackathons | modules/grants/SKILL.md |
| Data room / missing documents | modules/data-room/SKILL.md |
| Runway / treasury / burn rate | modules/runway/SKILL.md |
| Fundraising strategy / round timing | modules/strategy/SKILL.md |
| Full fundraising prep | commands/fundraise-prepare.md |
