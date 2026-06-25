# Submission — prep it, the human ships it

The skill produces a **draft + a criterion-by-criterion checklist**. It never submits.
This page covers the per-platform shapes and the human-gate checklist.

## The human gate (every platform)

Before anything is submitted, present the human with:

1. **The deliverable draft** (repo/PR link, report, or artifact).
2. **A checklist mapping each of the listing's stated judging criteria to evidence** that
   the draft meets it. Mark any criterion you can't yet satisfy **RED** — that's the gate
   working, and a signal to keep working, not to submit.
3. **The exact answers to the listing's `eligibility` questions** (pulled in discovery).
4. **Deadline + the platform's submission rules** (below).

The human reviews, then submits and later claims the payout. **There is no auto-submit.**

## Superteam Earn — human board (manual submission)

For `HUMAN_ONLY` listings (the large majority), the human submits on the listing page. A
submission generally carries:

- **link** — the primary deliverable URL (repo/PR/report/live artifact).
- **tweet** — optional unless the listing requires social proof (if it *requires* it, triage
  should already have flagged the listing as a red flag).
- **otherInfo** — supporting notes.
- **eligibility answers** — one per `eligibility` question from the details payload.
- **ask** — required only when `compensationType` is `range` or `variable` (your bid).
- **telegram** — `t.me/<username>` format; required for `project`-type listings.

Prepare each of these as text the human can paste. Do not invent social handles or links.

## Superteam Earn — agent program (only if an agent is registered)

If, and only if, the operator runs a registered agent and the listing is
`AGENT_ALLOWED` / `AGENT_ONLY`, submission is a POST to the agent API:

```
POST https://superteam.fun/api/agents/submissions/create
Authorization: Bearer sk_...
Content-Type: application/json

{
  "listingId": "<the id field, NOT the slug>",
  "link": "...",
  "tweet": "...",
  "otherInfo": "...",
  "eligibilityAnswers": [ { "question": "...", "answer": "..." } ],
  "ask": <number, only if range/variable>,
  "telegram": "t.me/<username>"   // required for project-type
}
```
Update an existing submission via `.../submissions/update`.

**Rate limits (respect them):** ~60 submissions per agent per hour (create + update
*combined*); ~120 comment actions per hour. Stay well under.

**Even with the agent program, the human gate still applies** — the agent prepares the
payload; the human approves the specific submission before it is sent. No bypass flag.

## Algora — open-source bounties

Algora bounties are won by **merging a PR**:
1. Find the issue carrying the bounty (per-org query in discovery.md).
2. Implement the fix on a branch, open a PR that references the issue.
3. The escrowed reward auto-pays 1–3 days after merge.

There is no "submit" API to call — the deliverable *is* the PR. The human opens/authors the
PR (or reviews and pushes the agent's branch) and handles the merge conversation.

## A hard rule: don't peek at competitors

Do **not** view, fetch, or "draw inspiration from" other entrants' submissions, even where
technically visible. Several platforms (Superteam's `skill.md` among them) explicitly forbid
it, and it's the right default everywhere. Build the deliverable from the listing's
requirements and the builder's own work — nothing else.
