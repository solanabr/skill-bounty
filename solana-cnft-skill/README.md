# Solana Compressed NFT (cNFT) Skill for Claude Code

A Claude Code skill for building compressed NFT (cNFT) applications on Solana using Metaplex Bubblegum V2, concurrent merkle trees, and the Metaplex DAS API.

> **Extends**: [solana-dev-skill](https://github.com/solana-foundation/solana-dev-skill)

## Overview

This skill enables Claude Code (and other AI agents) to build compressed NFT applications on Solana. cNFTs use concurrent merkle trees to reduce storage costs by ~100x compared to regular NFTs — minting 1 million cNFTs costs ~5 SOL instead of ~10,000 SOL.

```
┌──────────────────────────────────────────────────────────────┐
│                     solana-cnft-skill (addon)                 │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  cNFT Skills                                           │  │
│  │  ├── Bubblegum V2 (tree creation, minting, transfers)  │  │
│  │  ├── DAS API (fetching assets, proofs, by owner)       │  │
│  │  ├── MPL-Core Collections + Creator Verification        │  │
│  │  ├── Freeze/Thaw, Soulbound NFTs, Delegates            │  │
│  │  └── Update Metadata, Burn cNFTs                       │  │
│  └────────────────────────────────────────────────────────┘  │
│                           │                                    │
│                           ▼ references                         │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  solana-dev-skill (core)                               │  │
│  │  ├── Frontend (framework-kit, kit-web3-interop)         │  │
│  │  ├── Programs (Anchor, Pinocchio)                       │  │
│  │  ├── Testing (LiteSVM, Mollusk, Surfpool)              │  │
│  │  └── Security (program + client checklists)            │  │
│  └────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────┘
```

## What's Included

### cNFT-Specific Skills (This Addon)

| Skill | Description |
|-------|-------------|
| [bubblegum-overview.md](skill/bubblegum-overview.md) | cNFT concepts, merkle trees, V2 vs V1 comparison |
| [tree-creation.md](skill/tree-creation.md) | Creating and managing Bubblegum trees |
| [minting.md](skill/minting.md) | Minting cNFTs with/without collections |
| [transferring.md](skill/transferring.md) | Transfer, delegate, freeze/thaw, soulbound |
| [updating-burning.md](skill/updating-burning.md) | Update metadata and burn cNFTs |
| [collection-verification.md](skill/collection-verification.md) | MPL-Core collections, creator verification |
| [das-api.md](skill/das-api.md) | DAS API: fetching assets and proofs |
| [resources.md](skill/resources.md) | SDK links, program IDs, RPC providers |

### Core Skills (from solana-dev-skill)

| Skill | Description |
|-------|-------------|
| frontend-framework-kit.md | React hooks, wallet connection |
| security.md | Security checklist (programs + clients) |
| programs-anchor.md | Anchor framework patterns |
| programs-pinocchio.md | High-performance Pinocchio |
| testing.md | LiteSVM, Mollusk, Surfpool |

## Installation

### Standard Install

```bash
git clone https://github.com/solanabr/solana-cnft-skill
cd solana-cnft-skill
./install.sh
```

Standard defaults:
- Location: `~/.claude/skills/`
- Installs both `solana-dev` and `solana-cnft` skills
- Copies `CLAUDE.md` to `~/.claude/`

### If You Already Have solana-dev-skill

The install script detects existing installations and only installs the cNFT addon.

## Default Stack

| Layer | Choice |
|-------|--------|
| **cNFT SDK** | `@metaplex-foundation/mpl-bubblegum` ^5.0.0 |
| **Framework** | Umi ^1.0.0 (`umi-bundle-defaults`) |
| **Program** | MPL-Bubblegum V2 |
| **Collections** | MPL-Core (with `BubblegumV2` plugin) |
| **DAS API** | Helius (recommended) |
| **Web Frontend** | Next.js 15 + @solana/kit + @solana/react-hooks |

## Agents

| Agent | Model | Purpose |
|-------|-------|---------|
| **cnft-architect** | opus | cNFT architecture, tree design, collection strategy |
| **cnft-builder** | sonnet | cNFT implementation, minting, transferring |
| **das-engineer** | sonnet | DAS API, fetching, proof management |
| **tech-docs-writer** | sonnet | Documentation |

## Commands

| Command | Purpose |
|---------|---------|
| **/create-tree** | Create a new Bubblegum V2 merkle tree |
| **/mint-cnft** | Mint a compressed NFT |
| **/fetch-cnfts** | Fetch cNFTs by owner, collection, or asset ID |
| **/quick-commit** | Quick commit with conventional messages |

## Usage Examples

### Tree & Mint
```
"Create a Bubblegum V2 tree for 16K cNFTs on devnet"
"Mint a compressed NFT into my tree"
"Mint 100 cNFTs to a collection"
```

### Transfer & Manage
```
"Transfer a cNFT to another wallet"
"Set a delegate on my cNFT"
"Freeze a cNFT in my collection"
"Make a cNFT soulbound"
```

### Fetch & Query
```
"Show me all cNFTs owned by this wallet"
"Show me all cNFTs in this collection"
"Get the asset proof for this cNFT"
```

## Program Addresses

| Program | Address |
|---------|---------|
| MPL-Bubblegum V2 | `BGUMAp9Gq7iTEuizy4pqaxsTyUCBK68MDfK752saRPUY` |
| SPL Account Compression | `cmtDvXumGCrqC1Age74AVPhSRVXJMd8PJS91L8KbNCK` |
| SPL Noop | `noopb9bkMVfRPU8AsbpTUg8AQkHtKwMYZiFUjNRtMmV` |

## Repository Structure

```
solana-cnft-skill/
├── CLAUDE.md                    # Claude configuration
├── README.md                    # This file
├── install.sh                   # Installation script
├── LICENSE                      # MIT License
│
├── skill/                       # cNFT skills
│   ├── SKILL.md                # Entry point
│   ├── bubblegum-overview.md   # Concepts
│   ├── tree-creation.md        # Tree management
│   ├── minting.md              # Minting
│   ├── transferring.md         # Transfer/delegate/freeze
│   ├── updating-burning.md     # Update/burn
│   ├── collection-verification.md  # Collections
│   ├── das-api.md              # DAS API
│   └── resources.md            # References
│
├── agents/                      # Specialized agents
├── commands/                    # Workflow commands
└── rules/                       # Code rules
```

## Development Workflow

### Two-Strike Rule
If a build or test fails twice on the same issue:
1. **STOP** immediately
2. Present error output and code change
3. Ask for user guidance

## Related

- [solana-dev-skill](https://github.com/solana-foundation/solana-dev-skill) - Core Solana development skill (required dependency)

## License

MIT License - see [LICENSE](LICENSE) for details.

---

Maintained by [Superteam Brazil](https://github.com/solanabr)
