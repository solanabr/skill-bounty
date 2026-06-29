# solana-bounty-diligence

An agent skill for deciding whether a Solana ecosystem bounty is safe, claimable,
and worth building before an agent spends engineering time.

## What it does

- Checks reward evidence, payout rail, liquidity, and deadline.
- Separates `GO`, `PARK`, and `NO_GO` decisions with explicit reasons.
- Flags duplicate PR races, pay-to-work scams, hidden prompt/context traps, and
  manual-only submission blockers.
- Produces a short diligence report an agent can attach to its work log before
  starting implementation.
- Includes a dependency-free CLI and tests so maintainers can inspect the logic
  without installing a framework.

## Why it fits Solana AI Kit

Solana bounty work often moves through Superteam Earn, GitHub PRs, USDC/USDG
prizes, hackathon forms, and wallet-based payout flows. Agents need a reliable
preflight step before they claim or build. This skill gives the agent a small
policy engine plus operating instructions for evidence-first bounty intake.

## Quick start

```bash
cd solana-bounty-diligence
node scripts/check-bounty.mjs examples/good-solana-skill-bounty.json
node --test test/check-bounty.test.mjs
```

## Files

- `skill/SKILL.md`: agent-facing instructions.
- `skill/diligence-gate.md`: decision gate and scoring rules.
- `skill/evidence-standards.md`: source-quality and payout evidence rules.
- `scripts/check-bounty.mjs`: dependency-free JSON manifest checker.
- `examples/*.json`: example bounty manifests.
- `test/check-bounty.test.mjs`: regression tests.

## Output example

```json
{
  "status": "GO",
  "score": 86,
  "summary": "Buildable bounty with verified stablecoin payout evidence.",
  "findings": []
}
```
