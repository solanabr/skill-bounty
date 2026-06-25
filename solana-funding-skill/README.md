# solana-funding — a Claude Code skill

**Find Solana funding you can actually win, triage it honestly, and prep a submission — without scraping, auto-submitting, or ever touching a wallet.**

A skill for the [Solana AI Kit](https://github.com/solanabr/solana-ai-kit). It gives a Solana founder, builder, or their coding agent a disciplined pipeline for the *startup/GTM/funding* lane: the money that funds everything else.

## The problem it solves

Funding is scattered across Superteam Earn, Algora, and a dozen grant programs, and most listings aren't worth your time — they split a headline pool across ten winners, require a Twitter thread you can't control, or need a toolchain you don't have. Builders burn days on listings they were never going to win, then notice the deadline on the one that fit.

Worse, the obvious automation is the wrong automation: scraping boards and auto-submitting is against platform terms, gets accounts banned, and quietly puts a wallet at risk. There's a real gap between "ignore funding" and "let a bot spray submissions."

This skill fills that gap. It does the boring, judgment-heavy parts — discovery and triage — mechanically and honestly, and stops at a reviewed draft so a **human** makes every outward move.

## What it does

1. **Discover** — pulls open listings from public, keyless APIs (Superteam Earn human board, the Superteam agent program, Algora bounties, grant programs). It encodes the **two-feed gotcha**: the Superteam *agent* feed is a small gated pilot, while the live market is the *human board* — query the wrong one and a thriving market looks dead.
2. **Triage** — runs a **reward-blind deliverability assessment first** ("can this actually be finished to a winning standard, by me, with a gradeable finish line?"), then a red-flag pass (mandatory social/video/login/KYC, hold-your-own-funds, subjective judging, vuln lotteries, multi-week scope on a short deadline), and only *then* looks at the prize to rank survivors by reward-per-effort and stack/founder-market fit. For split pools it counts the realistic **per-winner slice**, not the headline total.
3. **Prepare** — drafts the deliverable plus a **criterion-by-criterion checklist** mapped to the listing's stated judging criteria and the exact answers to its eligibility questions, marking anything unmet **RED**.
4. **Human reviews and submits** — the skill's job ends at a ready-to-paste draft. The human submits and claims the payout into their own wallet.

## Safety model (these are features, not disclaimers)

- **Read-only, public, keyless.** No scraping, no headless browsers, no login/KYC.
- **Human-in-the-loop, always.** No auto-submit mode and no bypass flag exist — by design, not as a setting.
- **Never touches funds or secrets.** A wallet seed or private key never enters the skill, a file it writes, or a chat. Optional API keys live only in a git-ignored `.env` and are masked on print. Payouts are claimed by the human.
- **Honest triage & fair play.** A gig that can't be won is a SKIP regardless of reward. No fabricated links or proofs. No peeking at competitors' submissions.

Full contract: [skill/compliance.md](skill/compliance.md).

## Install

```bash
git clone https://github.com/<your-org>/solana-funding-skill
cd solana-funding-skill
./install.sh                 # -> ~/.claude/skills/solana-funding (works in any project)
# or install into a kit checkout:
./install.sh /path/to/solana-ai-kit/skills
```

Then, in Claude Code:

```
/find-funding
```

You can also run discovery directly, with no credentials:

```bash
npx tsx scripts/fetch-listings.ts            # ranked, red-flag-annotated shortlist
npx tsx scripts/fetch-listings.ts --json     # machine-readable
```

No setup is required for the default path. The optional advanced/agent paths read keys from a git-ignored `.env` — copy [.env.example](.env.example) only if you need them.

## Layout

```
skill/
  SKILL.md        entry point + task routing (start here)
  discovery.md    verified public endpoints + the two-feed gotcha
  triage.md       reward-blind rubric, red-flag taxonomy, reward-per-effort scoring
  submission.md   per-platform submission shapes, rate limits, the human-gate checklist
  compliance.md   the read-only / no-scrape / no-auto-submit / no-wallet contract
  resources.md    curated links
commands/
  find-funding.md the /find-funding slash command
scripts/
  fetch-listings.ts  keyless helper: fetch + first-pass triage of the human board
install.sh        installer
```

## Why this skill / founder-market fit

Built by the author of **GEKOS**, a local-first, human-in-the-loop job/gig triage co-pilot that reads only free public APIs, never scrapes, and never auto-applies. This skill ports that hard-won discipline — reward-blind triage, two-gate human review, strict read-only/no-wallet boundaries — to Solana funding. The two-feed gotcha and the endpoint drift notes in [skill/discovery.md](skill/discovery.md) come from empirically probing the live APIs, not from documentation.

## License

[MIT](LICENSE).
