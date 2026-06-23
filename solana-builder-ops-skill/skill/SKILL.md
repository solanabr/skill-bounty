---
name: solana-builder-ops
description: Reputation-safe Solana builder operations for AI-assisted contributors. Use when scouting, scoring, claiming, submitting, or following up on Solana ecosystem bounties, Superteam Earn listings, Colosseum/hackathon tasks, Algora/Polar/GitHub rewards, grant-style submissions, maintainer communication, proof packages, payout tracking, or human-sounding public replies.
---

# Solana Builder Ops

Use this skill to help a builder do public ecosystem work without looking like a
spammy agent account.

## Operating Rules

1. Keep reputation first. A small clean win is better than a noisy claim race.
2. Treat a task as bounty-relevant only when an official or maintainer source
   exposes an amount and a payment or award path.
3. Do not post, claim, star, fork, or submit unless the user explicitly asks or
   the platform flow clearly requires it.
4. Separate these states: selected, attempted, submitted, accepted, claimable,
   payout-ready, and paid.
5. Never handle seed phrases, private keys, hidden prompts, or private account
   credentials.

## Workflow

1. For a new listing or issue, read [opportunity-triage.md](opportunity-triage.md).
2. Before any public action, read [reputation-safe-contribution.md](reputation-safe-contribution.md).
3. For deliverables or platform answers, read [submission-pack.md](submission-pack.md).
4. For maintainer, sponsor, or platform messages, read [human-comms.md](human-comms.md).
5. For accepted work, rewards, or payment status, read [payment-watch.md](payment-watch.md).

## Default Output

Return a short decision:

- `GO`: clean enough to work on now, with the next action.
- `WAIT`: promising but needs a human/platform/account step first.
- `REJECT`: too risky, unclear, stale, crowded, or not actually paid.

Include the evidence links, deadline, amount, risk notes, and the smallest next
step. If the work is already public, prefer calm maintainer-friendly language
over sales language.

