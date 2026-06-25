# CLAUDE.md — guidance for agents working in this repo

This repo is a **Claude Code skill**, not a running service. The product is the prose in
`skill/` plus one thin helper script. When editing, keep these invariants:

## What this skill is
A discover → triage → prepare pipeline for **Solana ecosystem funding** (bounties, grants,
open-source rewards). It reads public, keyless APIs, ranks opportunities reward-blind, and
hands a human a draft to review and submit. Entry point: [skill/SKILL.md](skill/SKILL.md).

## Non-negotiable invariants (do not regress these)
- **Read-only, public, keyless.** No scraping, no headless browsers, no login/KYC. If new
  data needs a private endpoint or a credential to *read*, it doesn't belong here.
- **Human-in-the-loop, always.** The skill drafts; a human submits. There is **no
  auto-submit and no bypass flag** — not as a hidden setting, not at all.
- **Never touches funds or secrets.** No wallet seed / private key ever enters this repo, a
  file it writes, or a chat. API keys live only in a git-ignored `.env`; mask on print.
  Payouts are claimed by the human into the human's own wallet.
- **Honest triage.** A gig that can't be won is a SKIP regardless of reward size. No
  fabricated links/handles/proofs. No peeking at competitors' submissions.
- **The two-feed gotcha is load-bearing.** The Superteam *agent* feed
  (`/api/agents/listings/live`) is a small gated pilot; the live market is the *human board*
  (`earn.superteam.fun/api/listings?status=open`). Don't conflate them.

## Layout
- `skill/SKILL.md` — entry point + routing. Progressive disclosure into:
  `discovery.md`, `triage.md`, `submission.md`, `compliance.md`, `resources.md`.
- `commands/find-funding.md` — the `/find-funding` slash command.
- `scripts/fetch-listings.ts` — keyless helper: fetch + first-pass triage of the human board.
- `install.sh` — installs the skill into `~/.claude/skills` (or a given dir).

## Style
Keep each `skill/*.md` focused and short so it loads cheaply. Endpoints drift — flag
empirically-observed shapes as such and tell the reader to verify, don't hardcode trust.
