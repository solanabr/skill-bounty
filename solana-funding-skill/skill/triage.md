# Triage — what's actually worth your time

Most listings are not winnable for most people. Triage exists to kill the bad ones fast,
*before* a reward number biases the decision. Run the three steps in order.

## Step 1 — Reward-blind deliverability assessment (do this FIRST)

**Hide the prize.** Ask only: *can this be completed to a winning standard, by this
builder/agent, with a clean, gradeable finish line?* Be brutal. A gig you can't actually
finish is worth $0 no matter the headline.

For each listing, answer:

1. **Is there a hard, gradeable finish line?** A concrete artifact (a repo, a PR, a
   deployed program with verifiable output, a written report with explicit requirements) —
   not "impress the judges." If success is purely subjective taste, downgrade hard.
2. **Can it actually be produced with the tools at hand?** Be honest about toolchain
   reality: an on-chain Rust/Anchor program needs a working Solana toolchain + a funded
   devnet keypair and must actually compile and deploy; a research report or a Claude Code
   skill needs none of that. Match the gig to what you can truly ship.
3. **What's the lone soft spot, and is it surmountable?** e.g. an *optional* short demo
   video is surmountable (screen capture). A *mandatory* social post is not (see red flags).

Write the verdict as **TAKE / BORDERLINE / SKIP** with one sentence of reasoning — still
without having looked at the reward.

## Step 2 — Red flags (auto-SKIP or heavy penalty)

Reject before considering the prize if the listing requires any of these. They are
structural ceilings, not preferences:

| Red flag | Why it's disqualifying |
|----------|------------------------|
| **Mandatory X/Twitter post, thread, follow, or engagement grading** | Requires operating a social account; graded on engagement you can't control. |
| **Mandatory produced video** (vs. an *optional* pitch) | Out of scope for a code/writing pipeline; a hard non-code deliverable. |
| **Account creation / login / KYC to participate** | Violates a read-only, no-login posture; ties the work to platform credentials. |
| **You must hold/deposit your own funds** (e.g. "hold $10 in your position") | Puts the operator's money at risk to *enter* — never required for honest work. |
| **Purely subjective judging, no criteria** | No gradeable finish line; effort doesn't convert to a predictable outcome. |
| **"Find a critical vuln" lotteries** | Payout depends on a vuln existing *and* being found first; a bad security claim also damages reputation. |
| **Multi-week senior scope vs. a short deadline** | Can't reach winning quality in the time available. |

## Step 3 — Reward-per-effort + stack match (NOW look at the prize)

Only for listings that survived Steps 1–2:

- **True reward, not headline.** If the details payload has a `rewards` split map
  (`{"1":400,"2":400,...}`), the realistic payout is a **single slice** (e.g. $200–$400),
  not the pool total. A 10-winner pool is a better *odds* bet but a smaller *amount* —
  weigh both. Discount non-stablecoin tokens (SOL/other) — you can't be sure of USD value.
- **Effort estimate.** Rough hours to a winning-quality deliverable, including testing/docs.
- **Reward ÷ effort.** Rank survivors by this. A clean $400 you can win beats a $5,000 you
  probably can't.
- **Deadline runway.** Drop anything you can't finish to winning quality before `deadline`.
- **Stack match.** Flatten the listing's `skills`/`subskills` and compare to the builder's
  real strengths. A perfect-fit gig at a lower reward usually beats a stretch-fit at a
  higher one — especially where eligibility asks "why should *you* be the creator?"
  (founder-market-fit): pick the gig you can credibly claim.

## Output of triage

A ranked shortlist, each row carrying: **verdict** (TAKE/BORDERLINE/SKIP), **one-line
reasoning**, **true expected payout**, **effort estimate**, **deadline runway**, and any
**red-flag warnings**. Present it to the human — the human picks the target. Then move to
[submission.md](submission.md) to prep the chosen one.

> The discipline that makes this work: the reward-blind pass in Step 1 routinely kills the
> highest-paying listings and surfaces a modest one as the only real target. That's the
> system working, not failing.
