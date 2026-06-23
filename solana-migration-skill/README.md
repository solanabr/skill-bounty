# Solana Migration Skill for Claude Code

> **A production-ready AI skill that turns your coding agent into an expert Solana program upgrade and state migration engineer.**

[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Solana AI Kit Compatible](https://img.shields.io/badge/Solana%20AI%20Kit-compatible-9945FF)](https://github.com/solanabr/solana-ai-kit)
[![Anchor 0.31+](https://img.shields.io/badge/Anchor-0.31%2B-orange)](https://www.anchor-lang.com/)
[![GitHub](https://img.shields.io/badge/GitHub-modest12345678-181717?logo=github)](https://github.com/modest12345678/solana-migration-skill)

---

## The Problem

Upgrading a Solana program is one of the most stressful operations a team will face. When account layouts change — adding fields, removing fields, changing types — developers must write complex migration scripts to `realloc` every PDA and reserialize its data. This process has:

- **Bricked production programs** when `realloc` panics mid-migration
- **Lost user funds** from discriminator mismatches after struct renames
- **Caused hours of downtime** from poorly sequenced deploy + migrate operations
- **Confused entire teams** about whether to use eager (batch) or lazy (on-demand) migration

There is no authoritative, current, production-grade resource for this in the Solana ecosystem. This skill fills that gap.

---

## Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                    solana-migration-skill                             │
│                                                                      │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │  Migration Capabilities                                        │  │
│  │  ├── IDL Diff Analysis (discriminators, size math, breakage)   │  │
│  │  ├── Eager Migration (batch realloc + reserialize scripts)     │  │
│  │  ├── Lazy Migration (zero-downtime, version-field pattern)     │  │
│  │  ├── Deployment Orchestration (buffer → multisig → verify)     │  │
│  │  ├── Security Auditing (Squads v4, pre-flight checklist)       │  │
│  │  └── Migration Testing (LiteSVM, regression fixtures, CI)     │  │
│  └────────────────────────────────────────────────────────────────┘  │
│                              │                                       │
│                              ▼ references                            │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │  solana-dev-skill (core)                                       │  │
│  │  ├── Programs (Anchor, Pinocchio)                              │  │
│  │  └── Security (program + client checklists)                    │  │
│  └────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────┘
```

---

## What's Included

| Skill File | What It Covers |
|---|---|
| [`skill/SKILL.md`](skill/SKILL.md) | Entry point — routing hub for all migration scenarios |
| [`skill/idl-analysis.md`](skill/idl-analysis.md) | IDL diffing, discriminator math, Borsh size tables, breaking change taxonomy |
| [`skill/eager-migration.md`](skill/eager-migration.md) | Batch `getProgramAccounts` + full TypeScript migration script templates |
| [`skill/lazy-migration.md`](skill/lazy-migration.md) | Zero-downtime version-field pattern, Anchor `realloc` constraint, multi-version chains |
| [`skill/deployment.md`](skill/deployment.md) | Build → buffer → Squads v4 upgrade → verify → rollback orchestration |
| [`skill/security.md`](skill/security.md) | Upgrade authority spectrum, 13-item pre-flight checklist, Squads v4 setup |
| [`skill/testing.md`](skill/testing.md) | LiteSVM migration fixtures, regression tests, GitHub Actions CI snippet |
| [`agents/migration-engineer.md`](agents/migration-engineer.md) | Full-project migration agent config |
| [`commands/diff-idl.md`](commands/diff-idl.md) | `/diff-idl` — structured IDL comparison workflow |
| [`commands/gen-migration.md`](commands/gen-migration.md) | `/gen-migration` — end-to-end guided migration workflow |

---

## Installation

### One-line install (bash)

```bash
curl -sSL https://raw.githubusercontent.com/modest12345678/solana-migration-skill/main/install.sh | bash
```

### Clone and install

```bash
git clone https://github.com/modest12345678/solana-migration-skill.git
cd solana-migration-skill
bash install.sh
```

### Manual install

Copy the `skill/` directory into your Claude Code skills folder:

```bash
cp -r skill/ ~/.claude/skills/solana-migration/
```

Then add to your `CLAUDE.md` or agent config:

```markdown
@~/.claude/skills/solana-migration/SKILL.md
```

---

## Usage Examples

Once installed, just ask your agent naturally:

```
"I'm upgrading my Anchor program. Here's the old IDL and the new IDL.
 What accounts need to change and by how many bytes?"
```

```
"Generate a TypeScript migration script that reallocates all UserProfile
 accounts for my new IDL. I have ~50,000 accounts on mainnet."
```

```
"My program has 2 million accounts. I can't batch migrate them.
 Show me how to implement lazy migration with a version field."
```

```
"Walk me through deploying my upgraded program safely using
 Squads v4 multisig as the upgrade authority."
```

```
"Generate a LiteSVM test that verifies my migration instruction
 correctly reallocates a UserState account from v1 to v2 layout."
```

```
"Audit my upgrade path. Here's my current authority setup.
 What are the risks before I push to mainnet?"
```

---

## Default Stack

| Layer | Choice | Why |
|---|---|---|
| Framework | Anchor `0.31.x` | Stable, `realloc` constraint built-in |
| Client | `@coral-xyz/anchor` `0.31.x` | Matches on-chain version |
| Testing | LiteSVM | Fastest Solana VM for TypeScript tests |
| Multisig | Squads Protocol v4 | Industry standard for upgrade authority |
| RPC | Helius / Triton | Needed for `getProgramAccounts` at scale |

---

## Contributing

PRs welcome. Please open an issue first for major changes.

## License

MIT — see [LICENSE](LICENSE)
