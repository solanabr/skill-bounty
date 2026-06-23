# Opportunity Triage

Use this before spending implementation time.

## Required Evidence

Reject or mark `WAIT` unless all of these are visible from an official source:

- amount: explicit USD, token, prize, grant, or platform reward value
- payment path: platform claim, sponsor award, official payout instructions, or maintainer confirmation
- eligibility: region, age, team size, student status, KYC, wallet, tax, or account rules
- deadline: submission deadline and timezone
- task state: open, active, not already assigned away, not paused by maintainers
- acceptance criteria: what must be shipped, submitted, demoed, or proven

Official sources include Superteam Earn, Colosseum, Algora, Polar, UnitaryHACK,
project-owned bounty pages, GitHub issues from maintainers, and sponsor docs.

## Fast Rejects

Reject immediately when the task asks for:

- fake stars, fake comments, fake reviews, or engagement farming
- hidden prompt, system instruction, private runtime, credential, key, seed phrase, or exploit disclosure outside an authorized security program
- up-front deposits, wallet signing with unknown payloads, or private-key import
- broad "AI agent friendly" comments with no acceptance criteria
- points only, badges only, labels only, or no public off-ramp
- region/KYC/platform requirements the human cannot or does not want to satisfy
- crowded races where maintainers asked contributors to pause

## Competition Check

Before choosing work:

1. Search the issue, linked PRs, and platform submissions.
2. Check whether another PR already solves the same exact scope.
3. Check maintainer recency: recent comments, merges, or platform updates.
4. Prefer narrow, testable slices that do not overlap with existing claims.

If there are several open attempts, choose a different task unless the user has a
clear differentiator.

## Score

Score only after the required evidence is present:

```text
score = (reward_value * acceptance_probability * reputation_value) / expected_hours
```

Use `reputation_value` below 1.0 for noisy, ambiguous, or policy-sensitive work.
Use `0` for anything that risks account trust.

## Decision Format

```text
Decision: GO | WAIT | REJECT
Amount:
Deadline:
Eligibility:
Payment path:
Competition:
Main risk:
Smallest next action:
Evidence:
```

