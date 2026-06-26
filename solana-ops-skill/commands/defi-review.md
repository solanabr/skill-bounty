---
name: defi-review
description: Run a responsible DeFi trust audit on a Solana protocol. Checks admin governance, token vesting, oracle safety, MEV protection, upgrade authority, liquidity exit guarantees, and on-chain transparency. Produces a findings report with a READY/NOT READY verdict.
---

# /defi-review

Run a responsible DeFi trust audit using the `defi-reviewer` agent.

## Usage

```
/defi-review [--scope <scope>]
```

## Options

| Flag | Values | Description |
|------|--------|-------------|
| `--scope` | `launch` | Full pre-launch audit (all 7 domains) — **default** |
| `--scope` | `admin` | Admin keys, multisig, timelock only |
| `--scope` | `token` | Token vesting and allocation only |
| `--scope` | `oracle` | Oracle safety and price feed hygiene only |
| `--scope` | `mev` | Slippage, front-running, MEV protection only |
| `--scope` | `upgrade` | Upgrade authority and program immutability only |
| `--scope` | `exit` | Liquidity exit and withdrawal guarantees only |
| `--scope` | `transparency` | On-chain config and event emission only |

## What the Review Produces

1. **Findings Report** — categorized as 🔴 Critical / 🟡 High / 🟢 Pass / ⬜ N/A, each with a code-level fix
2. **Checklist Completion** — percentage complete per domain with a visual bar
3. **Verdict** — `✅ READY FOR LAUNCH` or `❌ NOT READY — [N] critical issues must be resolved`

## Examples

```bash
# Full pre-launch audit (recommended before mainnet)
/defi-review

# Only check oracle safety (quick targeted review)
/defi-review --scope oracle

# Check governance and transparency before DAO vote
/defi-review --scope admin
```

## Process

1. Load skill files based on `--scope`
2. Spawn `defi-reviewer` agent with the protocol code in context
3. Agent reviews against each checklist item with code evidence
4. Output findings report with verdict

## Notes

- Always checks upgrade authority regardless of scope — a single EOA on mainnet is always flagged
- "READY" verdict requires zero 🔴 Critical findings; 🟡 High findings may exist with documented mitigation
- For architecture design (before code exists), use the `defi-reviewer` agent directly
