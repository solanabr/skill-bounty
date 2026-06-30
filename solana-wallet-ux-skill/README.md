# Solana Wallet UX Skill for Claude Code

> **Extends**: [solana-dev-skill](https://github.com/solana-foundation/solana-dev-skill) — Core Solana development (programs, frontend SDK mechanics, testing, security)

## Overview

The interaction-pattern layer between solana-dev-skill's API mechanics and the frontend agent's component skeletons. Every Solana dApp has wallet interaction, but the UX patterns for how wallet connection, transaction signing, error recovery, and confirmation should *behave* are scattered across Phantom docs, Solana docs, Discord channels, and hard-won experience.

This skill provides decision frameworks, code templates, and anti-patterns for:

- **Wallet connection lifecycle** — multi-wallet detection, auto-reconnect, session persistence, wallet switching
- **Transaction preview UX** — pre-sign simulation, balance changes, fee breakdown, human-readable instruction decode
- **Confirmation lifecycle** — processed/confirmed/finalized, WebSocket vs polling, timeout/drop detection
- **Error recovery** — Anchor error parsing, Phantom error codes, recovery action per error class
- **Priority fee UX** — estimation, congestion indicators, fee tier selection, Jito tips
- **Retry & dropped transactions** — blockhash expiry, resubmission, fee escalation, idempotency
- **Mobile wallet UX** — Phantom deep links, session tokens, iOS limitations, app context switching
- **Multi-transaction flows** — Address Lookup Tables, versioned transactions, batch signing, partial failure

```
+-----------------------------------------------------------+
|              Solana dApp Frontend Stack                    |
+-----------------------------------------------------------+
|                                                            |
|  YOUR DAPP CODE                                            |
|    Uses @solana/kit hooks, builds transactions             |
|                                                            |
+-----------------------------------------------------------+
|                                                            |
|  THIS SKILL (solana-wallet-ux)                             |
|    Wallet UX patterns, transaction interaction behavior,   |
|    error recovery, confirmation UX, mobile deep links      |
|                                                            |
+-----------------------------------------------------------+
|                                                            |
|  solana-dev-skill (core)                                   |
|    Provider setup, hook wiring, Kit types, IDL clients     |
|                                                            |
+-----------------------------------------------------------+
|                                                            |
|  @solana/kit v6.x | React 19 | Next.js 15                  |
|                                                            |
+-----------------------------------------------------------+
```

## What's Included

### Wallet UX Skills (This Addon)

| Skill | Description |
|-------|-------------|
| [wallet-connection.md](skill/wallet-connection.md) | Full wallet connection lifecycle: detection, multi-wallet UI, auto-reconnect, session persistence, wallet switching, "not installed" UX |
| [tx-preview-ux.md](skill/tx-preview-ux.md) | Pre-sign transaction simulation and preview: balance changes, fee breakdown, human-readable instruction decode |
| [tx-lifecycle-ux.md](skill/tx-lifecycle-ux.md) | Confirmation lifecycle: processed/confirmed/finalized, WebSocket vs polling, timeout/drop detection |
| [error-recovery.md](skill/error-recovery.md) | Error taxonomy and recovery: Anchor error parsing, Phantom error codes, recovery action per error class |
| [priority-fee-ux.md](skill/priority-fee-ux.md) | Priority fee UX: estimation, congestion indicators, fee tier selection, Jito tips |
| [retry-dropped.md](skill/retry-dropped.md) | Retry and dropped transaction handling: blockhash expiry, resubmission, fee escalation, idempotency |
| [mobile-ux.md](skill/mobile-ux.md) | Mobile wallet UX: Phantom deep links, session tokens, iOS limitations, app context switching |
| [multi-tx-flows.md](skill/multi-tx-flows.md) | Multi-transaction flows: Address Lookup Tables, versioned transactions, batch signing, partial failure UX |

## Installation

### Standard Install

```bash
git clone https://github.com/solanabr/solana-wallet-ux-skill.git
cd solana-wallet-ux-skill
./install.sh -y
```

### Install to Project Directory

```bash
./install.sh --project
```

### Manual Install

Copy the `skill/` directory to `~/.claude/skills/solana-wallet-ux/` or `./.claude/skills/solana-wallet-ux/`.

## Default Stack (2026)

| Layer | Choice |
|-------|--------|
| Transaction library | `@solana/kit` v6.x (functional, tree-shakable) |
| Frontend framework | React 19 + Next.js 15 |
| Wallet priority | Phantom first, Solflare second, Backpack third |
| Confirmation default | `confirmed` for UI, `finalized` for critical operations |
| Error strategy | Simulate before signing, parse Anchor errors from logs |
| Mobile strategy | Web-first with Phantom deep links, delegate MWA to solana-mobile |

## Delegation

This skill explicitly delegates to avoid duplication:

| Topic | Delegate to |
|-------|-------------|
| Provider setup, hooks, Kit types | `solana-dev-skill → frontend-framework-kit.md` |
| Transaction building (instruction assembly) | `solana-dev-skill → kit-web3-interop.md` |
| Visual design, component skeleton | `solana-frontend-engineer` agent |
| Generic React performance | `vercel-labs → react-best-practices` |
| Generic web accessibility | `vercel-labs → web-design-guidelines` |
| React Native MWA protocol | `solana-mobile → mwa/` |
| Swap API integration | `jup-ag → agent-skills` |

## Usage Examples

```
> How do I show users what a transaction will do before they sign?
→ Read tx-preview-ux.md — simulate with simulateTransaction, show balance changes

> My transaction keeps getting dropped during congestion
→ Read retry-dropped.md — escalate priority fee, resubmit with fresh blockhash

> How do I handle Anchor custom errors on the frontend?
→ Read error-recovery.md — use AnchorError.parse() with IDL error map

> Users on mobile can't connect their wallet
→ Read mobile-ux.md — use Phantom deep links, detect platform, handle redirect
```

## Repository Structure

```
solana-wallet-ux-skill/
├── skill/
│   ├── SKILL.md              # Entry point (YAML frontmatter + routing hub)
│   ├── wallet-connection.md  # Wallet connection lifecycle
│   ├── tx-preview-ux.md      # Pre-sign simulation and preview
│   ├── tx-lifecycle-ux.md    # Confirmation lifecycle
│   ├── error-recovery.md     # Error taxonomy and recovery
│   ├── priority-fee-ux.md    # Priority fee UX
│   ├── retry-dropped.md      # Retry and dropped tx handling
│   ├── mobile-ux.md          # Mobile wallet UX
│   ├── multi-tx-flows.md     # Multi-transaction flows
│   └── evals/
│       └── evals.json        # Test prompts for skill verification
├── README.md
├── install.sh
├── LICENSE
├── CLAUDE.md
└── .gitignore
```

## Development Workflow

### Two-Strike Rule

If a build or test fails twice on the same issue:
1. **STOP** immediately
2. Present error output and code change
3. Ask for user guidance

## Contributing

1. Fork the repository
2. Create a branch: `git checkout -b feat/<scope>-<description>-<DD-MM-YYYY>`
3. Make changes following the existing patterns
4. Ensure all markdown links in SKILL.md resolve to real files
5. Commit with Conventional Commits (`feat:`, `fix:`, `docs:`)
6. Open a PR

## License

MIT — see [LICENSE](LICENSE)

---

Maintained by [Ahmed Mekkawi](https://github.com/ahmed-mekky) — ahmad.mekky@proton.me
