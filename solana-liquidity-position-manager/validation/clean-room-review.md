# Clean-Room Review

Checked on 2026-06-30.

## Scope

This review treats the package as if a fresh reviewer or agent only sees the public product files:

- `README.md`
- `skill/SKILL.md`
- `EVALUATION.md`
- `skill/examples/demo-transcripts.md`
- `validation/blind-eval-cases.json`
- `validation/quality-gate.sh`
- `SUBMISSION.md`
- `PR_DESCRIPTION.md`
- `LIVE_DEMO.md`

Only public product files are in scope.

## Pass Criteria

- The first minute of review should communicate that this is a production LP operations skill, not a trading bot.
- The package should show realistic use cases before asking the judge to run code.
- The safety boundary should be explicit: no private keys, no signing, no automatic execution, no financial advice.
- Realistic scenarios should cover Orca, Raydium, Meteora, stale data, treasury review, execution boundaries, missing inventory, and alert fatigue.
- Verification should be runnable with one deterministic command after project-local dependencies are installed; that deterministic gate has no network dependency.
- Live proof commands should be clearly marked as live read-only checks, separate from deterministic CI checks.

## Weak Spots Found

- The first evaluation layer was mostly JSON plus deterministic checks, which is useful for machines but slower for a judge to scan.
- The README proof pack did not point directly to transcript-style examples.
- The phrase "position manager" risks sounding like another execution-oriented trading helper unless the operations posture is visible immediately.
- Static blind-eval checks prove reference coverage, not live semantic model behavior.
- The strongest live proof is Orca position-level. Meteora live proof is intentionally pool-level and must not be presented as user-position decoding.
- The earlier Orca UX still assumed the user already knew the Position account; many users start from wallet context or a position NFT mint.

## Fixes Applied

- Added `skill/examples/demo-transcripts.md` with prompt, expected behavior, and validation hook for each major scenario.
- Added this clean-room review so the judge can see what was tested, what was weak, and what remains out of scope.
- Kept `EVALUATION.md` explicit that the eval does not call live RPC and does not ask a model to self-grade.
- Extended the quality gate to require demo transcripts and clean-room review artifacts.
- Added a live read-only Orca Position -> Whirlpool review and `pnpm run demo:full` composition into an operations memo.
- Added deterministic Orca wallet-to-position discovery with `pnpm run demo:wallet`, so the first-run flow can start from wallet + position NFT mint before handing off to the same review path.
- Added optional live Orca wallet-discovery smoke with `pnpm run demo:wallet:live` and a ready-to-paste PR front door in `PR_DESCRIPTION.md`.
- Added deterministic Meteora active-bin replay for out-of-distribution behavior.
- Added live read-only Meteora DLMM pool context via Meteora's public Data API, explicitly marked as pool-level proof.
- Added `SUBMISSION.md` so the judge can see live evidence, commands, and the scorecard in one page.

## Residual Risks

- The skill now fetches narrowly scoped live protocol context for two read-only paths: Orca position-level review and Meteora pool-level review, plus deterministic wallet-discovery replay for the Orca onboarding path.
- Meteora live proof is not user-position account decoding; user position account or wallet remains a required missing input before a Meteora position memo.
- The deterministic blind eval is a package-behavior check, not a substitute for a live model benchmark.
- Rebalance outputs remain decision memos and scenario estimates, not optimal trading instructions.

## Result

Pass. The public package now has three judge-visible proof layers:

- deterministic tests and fixture checks;
- blind-eval scenarios;
- live read-only Orca and Meteora proof commands;
- demo transcripts plus clean-room review.
