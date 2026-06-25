---
name: diligence-check
description: Generate investor due diligence readiness reports for Solana startups. Use for PASS/WARNING/CRITICAL findings across team, product, security, legal, and financials.
---

# Due Diligence Engine

## Workflow

1. Gather available documentation list and metrics
2. Run readiness and data room scripts for baseline
3. Review each category below
4. Classify findings: PASS / WARNING / CRITICAL

## Review Categories

| Category | Key Questions |
|----------|---------------|
| Team | Background verified? Key person risk? |
| Product | Mainnet live? Demo works? |
| Metrics | On-chain data matches claims? |
| Financials | Burn, runway, cap table clean? |
| Security | Audit? Multisig? Incident plan? |
| Legal | Incorporation, IP, token memo? |
| Roadmap | Milestones realistic and funded? |
| Community | Organic or incentivized? |
| Partnerships | LOIs vs press releases? |

## Required Outputs

- Findings table with status per item
- Missing Documents list
- Investor Concerns (what a VC partner would push on)
- Required Next Steps (prioritized)

## Classification Rules

- **PASS**: Evidence provided and credible
- **WARNING**: Gap that slows diligence but not fatal
- **CRITICAL**: Likely blocker for institutional investment

## Edge Cases

- **Stealth mode**: Mark unavailable docs as WARNING with timeline to provide
- **Pre-revenue DeFi**: Emphasize TVL, audit, and smart contract risk
- **Consumer app**: Emphasize retention and wallet UX metrics
