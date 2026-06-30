---
description: "Scaffold a tamper-evident, hash-chained decision ledger into the current project"
---

You are scaffolding the agent-accountability decision ledger into the user's project.

## Overview
Add the decision-ledger spine (verdict schema + canonical JSON + hash chain + verify) so the user's agent
can record decisions before acting and prove they were not altered.

## Steps

1. **Confirm the target.** Identify where the agent's decision logic lives and where the ledger should be
   stored (in-memory, file, DB, or on-chain account). Ask if ambiguous.

2. **Copy the spine.** Bring in (or generate, matching) these modules:
   - `canonical.ts` — deterministic JSON ([verdict-and-chain.md](../skill/verdict-and-chain.md))
   - `ledger.ts` — `Decision`, `appendDecision`, `verifyChain`, `headHash`, reversal support
   Keep them pure (only Node `crypto`). Do not add network/wallet code here.

3. **Wire the agent.** At the point the agent decides, call `appendDecision(chain, decision)` **before**
   it acts, recording `conviction` (in `[0,1]`), `inputs` (including the market-implied probability it
   observed), `rationale`, and `decidedAt`.

4. **Add the tamper test.** Include a test that edits an entry and asserts `verifyChain` rejects it.
   Two-strike rule: if it fails twice on the same cause, STOP and ask.

5. **Persist + next steps.** Choose persistence; then point the user to `/anchor-root` (on-chain anchor)
   and `/score-agent` (calibration). For storing the anchor in a program account, delegate to
   installed `solana-dev` core skill.

## Guardrails
- No hardcoded secrets/urls/ids — env/config with documented defaults.
- Don't present sample data as real.
- Deliver: files changed, deps, and the command to run the tamper test.
