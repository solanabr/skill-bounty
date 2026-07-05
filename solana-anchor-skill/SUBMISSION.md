# Solana Anchor Skill Submission

Canonical repo: https://github.com/manueldezman/solana-anchor-skill

## What it does

This skill extends Codex with a production-oriented Solana Anchor workflow:

- Create new Anchor projects with preflight checks and transparent CLI recovery.
- Install or repair Anchor CLI/AVM setup without hidden automation.
- Build, review, and debug Anchor programs, accounts, constraints, PDAs, seeds, and bumps.
- Detect an existing Anchor test harness before generating tests.
- Generate runnable TypeScript/Mocha or Rust integration tests for IDL instructions, constraints, PDAs, authority checks, and numeric boundaries.
- Default to local `anchor test`, with Surfpool documented as an opt-in path for live external state.

## Validation

- `install.sh` passes shell syntax validation.
- Skill routing and trigger metadata were reviewed with `rg`.
- A disposable Anchor fixture was created and `anchor test` completed successfully.
- Toolchain and scaffold findings were converted into reusable anti-pattern guidance rather than incident-log notes.

## Structure

The submission follows the kit-style layout:

- `README.md`
- `LICENSE`
- `install.sh`
- `agents/openai.yaml`
- `commands/`
- `skill/SKILL.md`
- focused skill docs under `skill/`

