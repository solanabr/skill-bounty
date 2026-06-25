---
name: find-funding
description: Discover, triage, and prep Solana ecosystem funding (bounties, grants, open-source rewards) from public APIs. Read-only; the human reviews and submits.
---

# /find-funding

Run the full funding pipeline from [../skill/SKILL.md](../skill/SKILL.md): **discover → triage → prepare**. Never submits — the human gate is mandatory.

## What you do when invoked

1. **Discover** (see [../skill/discovery.md](../skill/discovery.md)).
   - Default source is the **Superteam Earn human board** (keyless). The fast path is the
     bundled helper:
     ```
     npx tsx scripts/fetch-listings.ts
     ```
     which prints open listings ranked clean-first with mechanical red-flag warnings.
   - If the user named another source (Algora org, a grants program), use the matching
     recipe in discovery.md instead.
   - Remember the **two-feed gotcha**: the agent feed (`/api/agents/listings/live`) is a
     small gated pilot; the live market is the human board. Don't report the market as dead
     because the agent feed is empty.

2. **Triage** (see [../skill/triage.md](../skill/triage.md)).
   - Run the **reward-blind Step 1** deliverability check FIRST, before showing any prize.
   - Apply the Step 2 red-flag table (mandatory social/video/login/KYC, hold-your-own-funds,
     subjective judging, vuln lotteries, multi-week scope vs. short deadline).
   - Only then (Step 3) weigh true reward-per-effort and stack/founder-market fit. For split
     pools, the realistic payout is **one slice**, not the pool total.

3. **Present a ranked shortlist** and let the **human pick** the target. Do not auto-select.

4. **Prepare** the chosen one (see [../skill/submission.md](../skill/submission.md)).
   - Produce a deliverable draft + a criterion-by-criterion checklist, plus exact answers to
     the listing's `eligibility` questions.
   - Mark any unmet criterion **RED**. Hand it to the human to review and submit.

## Hard rules (from [../skill/compliance.md](../skill/compliance.md))
- Read-only, public, keyless endpoints. No scraping, no login.
- No auto-submit and no bypass flag. The human approves each outward action.
- Never request, store, print, or transmit a wallet seed or private key. Payouts are claimed
  by the human into the human's own wallet.
- Don't view competitors' submissions.

## Arguments
- `$ARGUMENTS` — optional source or filter hint, e.g. `algora <org>`, `grants`, or a keyword
  to narrow the human-board shortlist. With no argument, default to the Superteam human board.
