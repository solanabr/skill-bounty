# solana-bot-commander

**Author:** kanghwe
**Repo:** https://github.com/kanghwe/solana-bot-commander
**Version:** 1.0.0
**License:** MIT

> You have 5–50 Solana wallets, each running a bot/miner, and no unified way to check them, claim rewards, or route funds to a treasury. Existing tools (Solscan, Birdeye, Helius webhooks) are read-only or single-wallet. This skill turns any AI agent into a multi-wallet bot fleet operator.

## What it does

Teaches an AI agent (Claude Code, Codex, Cursor) to manage a fleet of Solana bot wallets:

- **`check-all.sh`** — Check SOL + SPL token balances across N wallets in one command
- **`batch-sweep.sh`** — Sweep SOL from N wallets to a single treasury with rent buffer and retry logic
- **`setup.sh`** — One-shot installer that clones, configures PATH, and creates a wallets directory
- **Progressive SKILL.md** — Token-efficient routing table with 3 sub-skills (multi-wallet, batch-ops, automation)

## What sets it apart

- **Multi-wallet, not single-wallet.** Every other Solana CLI tool works on one keypair at a time. This skill bakes N-wallet operations into its core — the one thing real bot runners need.
- **Progressive loading.** The SKILL.md entry point is 40 lines. Sub-skills load on demand. Compare to monolithic skill files that dump 300 lines on first load.
- **Production scripts, not AI slop.** `check-all.sh` and `batch-sweep.sh` are tested bash scripts with error handling, retry logic, rent-buffer safety, and DRY_RUN mode. Ready to run, not pseudocode.
- **Bridges AI ops + system ops.** The automation sub-skill covers systemd timers, cron, and Telegram/Discord webhooks — the real infrastructure bot operators use, not toy demos.

## Quality

- 3 production-grade shell scripts (check, sweep, install)
- Every script has: usage docs, error handling, retry loop (sweep), DRY_RUN safety
- SKILL.md follows the reference structure (solana-game-skill): progressive routing to focused `.md` files
- SKILL.md + 3 sub-skills: 189 lines total (token-efficient)
- MIT licensed, public repo, ready to submodule
