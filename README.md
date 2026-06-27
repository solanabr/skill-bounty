# Solana AI Kit Skill Bounty — Submission

This repo contains my submission for the [Solana AI Kit Skill Bounty](https://superteam.fun/earn/listing/skills).

## Submitted Skill

### [solana-percolator-skill](./skills/solana-percolator-skill)

A Claude Code / AI agent skill for building perpetual futures protocols on Solana using the [Percolator](https://github.com/aeyakovenko/percolator) risk-engine library. Covers Percolator v16 architecture, account-local cross-margin, source-domain realizable credit, permissionless crank/recovery, wrapper integration, formal verification with Kani (258+51 proofs), and production best practices.

Includes:
- **8 progressive skill files** (engine, account model, credit model, crank/recovery, risk params, wrapper integration, testing/verification, resources)
- **4 specialist agents** (architect, engineer, security auditor, Solana guide)
- **2 commands** (`/verify-perps`, `/deploy-perps`)
- **Compilable examples** (minimal wrapper + Surfpool integration)
- **Installer scripts** (standard + custom interactive)

## Usage

To include this skill in the [Solana AI Kit](https://github.com/solanabr/solana-ai-kit):

```bash
git submodule add https://github.com/max-de-bug/solana-percolator-skill.git skills/solana-percolator-skill
```

## License

MIT
