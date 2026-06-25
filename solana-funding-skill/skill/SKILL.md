---
name: solana-funding
description: Discover, triage, and prepare submissions for Solana ecosystem funding — Superteam Earn bounties/projects, Algora open-source bounties, and grants. Provides reward-per-effort triage, stack matching, agent-eligibility detection, and compliance-safe submission prep. Read-only public APIs only — no scraping, no auto-submitting, never touches a wallet. The human always reviews and submits.
user-invocable: true
---

# Solana Funding Skill

Helps a Solana founder, builder, or their coding agent **find money they can actually win** — and prepare a strong submission — without wasting days on dead listings, mis-matched gigs, or work that can't legally be auto-completed.

This skill does three things, in order:

1. **Discover** open funding across the Solana ecosystem from public, keyless APIs.
2. **Triage** each opportunity with a brutal, reward-blind deliverability assessment so you only spend effort on things you can actually win.
3. **Prep** a submission draft and a criterion-by-criterion checklist — then hand it to the human to review and submit.

## Hard principles (non-negotiable)

These are baked into every routine below. They keep the skill legal, safe, and trustworthy:

- **Read-only, public APIs only.** Every endpoint here is public and keyless. No scraping, no headless browsers, no Terms-of-Service violations. See [compliance.md](compliance.md).
- **Human-in-the-loop, always.** The skill drafts; the human reviews and clicks submit. There is **no auto-submit mode and no bypass flag** — by design.
- **Never touches funds.** The skill never holds, requests, or transmits a wallet seed, private key, or API secret. Payouts are claimed by the human on the platform. See [compliance.md](compliance.md).
- **Honest triage over hype.** A high reward is not a reason to take a gig. The deliverability assessment runs *reward-blind* first. See [triage.md](triage.md).

## What this skill is for

Use this skill when the user asks to:

### Find funding
- "What Solana bounties / grants can I work on right now?"
- "Find me open Superteam Earn bounties in my stack."
- "Is there any open-source Solana bounty I could ship a PR for?"
- "What's payable and fresh, ranked by effort?"

### Decide what's worth it
- "Is this bounty actually winnable, or a trap?"
- "Rank these by reward-per-effort for my skills."
- "Which of these can a coding agent realistically complete?"

### Prepare a submission
- "Help me draft a submission for this listing."
- "What does this listing require, and does my draft meet every criterion?"
- "What are the submission rules / rate limits for this platform?"

## Operating procedure

### 1. Discover — see [discovery.md](discovery.md)
Pull open listings from the public endpoints. **Know the two-feed gotcha:** Superteam's *agent* feed and its *human* board are different endpoints with very different inventory — querying the wrong one makes a live market look dead. discovery.md has the exact, verified URLs and response shapes.

### 2. Triage — see [triage.md](triage.md)
For each candidate, run the **reward-blind deliverability assessment** first, then layer reward-per-effort and stack-match. Reject, *before looking at the prize*, anything that:
- requires posting on / following an account on X/Twitter, or producing a video, or other social-engagement grading;
- requires creating an account, logging in, or holding your own funds;
- is judged purely on subjective taste with no gradeable finish line;
- splits a headline pool across many winners (the real expected payout is the per-winner slice).

### 3. Prepare — see [submission.md](submission.md)
Draft the deliverable and a **criterion-by-criterion checklist** mapped to the listing's stated judging criteria. Surface the exact submission shape, required fields, and rate limits. **Do not submit** — present the draft + checklist to the human.

### 4. Human reviews and submits
The human checks each criterion, then submits on the platform and (later) claims the payout. The skill's job ends at a reviewed, ready-to-paste draft.

## Task routing

| User asks about... | Read |
|--------------------|------|
| Where to find open bounties/grants | [discovery.md](discovery.md) |
| Superteam Earn endpoints / the agent-vs-human feed | [discovery.md](discovery.md) |
| Algora open-source bounties | [discovery.md](discovery.md) |
| Is this gig winnable / worth it | [triage.md](triage.md) |
| Reward-per-effort ranking, stack match | [triage.md](triage.md) |
| Agent-eligibility (can an agent submit?) | [triage.md](triage.md), [submission.md](submission.md) |
| Submission body shape / required fields | [submission.md](submission.md) |
| Rate limits, deadlines, eligibility answers | [submission.md](submission.md) |
| Legality, ToS, scraping, wallet safety | [compliance.md](compliance.md) |
| Links and references | [resources.md](resources.md) |

## Commands

| Command | Description |
|---------|-------------|
| `/find-funding` | Pull open Solana funding, triage it reward-blind, and print a ranked, stack-matched shortlist with red-flag warnings. |

## Progressive disclosure (read when needed)

- [discovery.md](discovery.md) — verified public endpoints (Superteam Earn human board + agent program, Algora tRPC), response shapes, the two-feed gotcha.
- [triage.md](triage.md) — reward-blind deliverability rubric, red-flag taxonomy, reward-per-effort and stack-match scoring.
- [submission.md](submission.md) — per-platform submission shapes, required fields, rate limits, human-gate checklist.
- [compliance.md](compliance.md) — the legal/safety contract: read-only, no-scrape, no-auto-submit, no-wallet.
- [resources.md](resources.md) — curated links.
