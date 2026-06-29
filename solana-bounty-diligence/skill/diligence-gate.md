# Diligence Gate

## GO

Use `GO` only when all are true:

- official listing or maintainer policy proves a real payout route
- payout is fiat, USDC, USDG, USDT, SOL, or another liquid asset
- artifact can be produced without private credentials
- submission route is available or can be parked cleanly after artifact creation
- no direct duplicate PR already solves the same work
- task does not require hidden prompt/context disclosure
- required testing or evidence can be produced locally or with public data

## PARK

Use `PARK` when the opportunity is real but blocked by:

- account login
- KYC or tax form
- manual file upload
- API key or sandbox approval
- wallet setup
- maintainer assignment/admission
- missing private test environment

Parked work should include a ready submission packet, but should not fabricate
submission completion.

## NO_GO

Use `NO_GO` when any are true:

- pay-to-work, verification fee, or data-harvesting platform
- unclear or non-existent payout route
- gift cards, points, non-tradeable credits, or other illiquid rewards
- demands private keys, secrets, hidden prompts, or full runtime context
- unauthorized security testing
- saturated duplicate race with no material differentiator
- official policy says the agent/contributor is not accepted
- work requires hardware or private environment that the agent cannot validate

## Scoring

Start from 70.

Add:

- `+15` official funded platform or signed project policy
- `+10` liquid stablecoin or fiat rail
- `+10` direct GitHub PR submission route
- `+10` low competition, zero direct duplicate PRs
- `+5` clear acceptance criteria

Subtract:

- `-20` manual account or upload step
- `-20` uncertain assignment/admission
- `-25` existing direct duplicate PR
- `-30` hardware/private environment required
- `-40` unclear payout rail
- `-100` hard-stop safety violation

Recommended thresholds:

- `80+`: GO
- `45-79`: PARK unless all blockers are already solved
- `<45`: NO_GO
