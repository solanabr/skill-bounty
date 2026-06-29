---
name: solana-cnft
description: Compressed NFT (cNFT) development on Solana using Metaplex Bubblegum V2. Covers concurrent merkle trees, tree creation, minting, transferring, burning, updating, collection verification, DAS API, freezing/thawing, soulbound NFTs, and client SDK patterns. For core Solana program development (Anchor, Pinocchio), delegates to solana-dev skill.
user-invocable: true
---

# Solana Compressed NFT (cNFT) Skill

> **Extends**: [solana-dev-skill](../solana-dev/SKILL.md) - Core Solana development (programs, frontend, testing, security)

## What This Skill Is For

Use this skill when the user asks for:

### Bubblegum Trees & Tree Management
- Creating concurrent merkle trees for cNFT storage
- Configuring tree depth, buffer size, and canopy depth
- Fetching tree config and merkle tree accounts
- Delegating tree management authority

### Minting Compressed NFTs
- Minting cNFTs with or without MPL-Core collections
- Setting metadata (name, URI, creators, royalties)
- Parsing asset IDs from mint transactions
- Minting to collections with `BubblegumV2` plugin

### Transferring & Managing cNFTs
- Transferring cNFTs between wallets
- Burning cNFTs permanently
- Updating cNFT metadata
- Delegating cNFT authority
- Freezing and thawing cNFTs
- Creating soulbound (non-transferable) cNFTs

### Collections & Verification
- Setting and changing MPL-Core collections on cNFTs
- Verifying and unverifying creators
- Fetching cNFTs by collection
- Enabling `BubblegumV2` plugin on collections

### DAS API & Fetching
- Fetching individual cNFTs via `getAsset`
- Fetching cNFTs by owner via `getAssetsByOwner`
- Fetching cNFTs by collection via `getAssetsByGroup`
- Getting asset proofs for write operations
- Using `getAssetWithProof` helper

### Program Development (Delegate to Core Skill)
- For Anchor programs → [programs-anchor.md](../solana-dev/programs-anchor.md)
- For Pinocchio programs → [programs-pinocchio.md](../solana-dev/programs-pinocchio.md)
- For IDL/codegen → [idl-codegen.md](../solana-dev/idl-codegen.md)

## Default Stack Decisions (Opinionated)

### 1) Bubblegum V2 (Recommended)
- `@metaplex-foundation/mpl-bubblegum` ^5.0.0
- `@metaplex-foundation/umi` ^1.0.0
- `@metaplex-foundation/umi-bundle-defaults` ^1.0.0
- DAS API plugin auto-registered via `mplBubblegum()`

### 2) Tree Configuration Defaults
| Use Case | Max Depth | Canopy Depth | Buffer Size | Capacity | Cost |
|----------|-----------|--------------|-------------|----------|------|
| Small (gaming items) | 14 | 8 | 64 | 16,384 | ~0.34 SOL |
| Medium (event POAP) | 16 | 10 | 64 | 65,536 | ~0.71 SOL |
| Large (collection) | 18 | 12 | 64 | 262,144 | ~2.1 SOL |
| XL (mass adoption) | 20 | 13 | 1024 | 1,048,576 | ~8.5 SOL |

### 3) DAS API RPC Providers
- Helius (recommended, full DAS support)
- Triton
- Shyft
- Any RPC supporting Metaplex DAS API

### 4) Client SDK
- `@solana/client` + `@solana/react-hooks` for web frontends
- `@solana/kit` for RPC/transaction building
- Umi framework for Bubblegum interactions

### 5) Testing
- Programs: LiteSVM, Mollusk, Surfpool (see core skill)
- cNFT integration: DAS-enabled devnet RPC + Umi test utils

## Operating Procedure

### 1. Classify the Task Layer

| Layer | Examples | Skill File(s) |
|-------|----------|---------------|
| Overview/Concepts | How cNFTs work, merkle trees | [bubblegum-overview.md](bubblegum-overview.md) |
| Tree Management | Create tree, fetch tree config | [tree-creation.md](tree-creation.md) |
| Minting | Mint cNFT, mint to collection | [minting.md](minting.md) |
| Transferring | Transfer ownership, delegate | [transferring.md](transferring.md) |
| Updates/Burning | Update metadata, burn cNFT | [updating-burning.md](updating-burning.md) |
| Collections | Verify collection, creators | [collection-verification.md](collection-verification.md) |
| DAS API | Fetch assets, proofs, by owner | [das-api.md](das-api.md) |
| Reference | Links, SDKs, program IDs | [resources.md](resources.md) |
| Program/Anchor | On-chain cNFT programs | [programs-anchor.md](../solana-dev/programs-anchor.md) |

### 2. Pick the Right Agent

| Task Type | Agent | Model |
|-----------|-------|-------|
| cNFT architecture/design | cnft-architect | opus |
| cNFT implementation | cnft-builder | sonnet |
| DAS API / fetching | das-engineer | sonnet |
| Documentation | tech-docs-writer | sonnet |

### 3. Apply cNFT-Specific Patterns

**Tree Creation:**
- Choose depth = capacity you need; you cannot change it later
- Canopy depth speeds up proofs: store more nodes on-chain = smaller txs
- Use `{ truncateCanopy: true }` on `getAssetWithProof` to reduce tx size
- Balance: deeper tree = more capacity but larger proofs and higher cost

**Minting:**
- Always parse leaf from mint tx to get asset ID
- Use `parseLeafFromMintV2Transaction` after finalization
- For collections: MPL-Core collections need `BubblegumV2` plugin enabled

**Write Operations (transfer, burn, update, etc.):**
- Always call `getAssetWithProof` immediately before submitting
- Pass `{ truncateCanopy: true }` to avoid "Transaction too large" errors
- Proofs are stale if tree was modified between fetch and submit

**V2 vs V1:**
- V2 uses `LeafSchemaV2` - not backward-compatible with V1 trees
- V2 uses MPL-Core collections (not Token Metadata)
- V2 does NOT support decompression
- V2 adds freeze/thaw, soulbound NFTs, permanent delegates

### 4. Add Tests

- **Integration**: devnet mint + fetch + transfer flow
- **Programs**: LiteSVM/Mollusk (see [testing.md](../solana-dev/testing.md))
- **Two-strike rule**: If test fails twice, STOP and ask

### 5. Deliverables

When implementing changes, provide:
- Exact files changed with clear diffs
- Package dependencies (package.json)
- Build/test commands
- RPC provider considerations (DAS support required)

---

## Progressive Disclosure (Read When Needed)

### cNFT-Specific Skills (This Addon)

#### Core Concepts
- [bubblegum-overview.md](bubblegum-overview.md) - How cNFTs work, merkle trees, compression
- [das-api.md](das-api.md) - Metaplex DAS API: fetching assets and proofs

#### Operations
- [tree-creation.md](tree-creation.md) - Creating and managing Bubblegum trees
- [minting.md](minting.md) - Minting cNFTs (with/without collection)
- [transferring.md](transferring.md) - Transferring, delegating, freezing/thawing
- [updating-burning.md](updating-burning.md) - Updating metadata and burning
- [collection-verification.md](collection-verification.md) - Collections and creator verification

#### Reference
- [resources.md](resources.md) - Curated links, SDKs, program IDs

### Core Solana Dev Skills (from solana-dev-skill)

> These are provided by [solana-dev-skill](../solana-dev/SKILL.md) - install if not present

#### Web Frontend
- [frontend-framework-kit.md](../solana-dev/frontend-framework-kit.md) - React hooks, wallet connection
- [kit-web3-interop.md](../solana-dev/kit-web3-interop.md) - Kit ↔ web3.js boundary patterns

#### Program Development
- [programs-anchor.md](../solana-dev/programs-anchor.md) - Anchor framework patterns
- [programs-pinocchio.md](../solana-dev/programs-pinocchio.md) - Pinocchio high-performance programs
- [idl-codegen.md](../solana-dev/idl-codegen.md) - IDL generation and client codegen

#### Core Testing & Security
- [testing.md](../solana-dev/testing.md) - LiteSVM, Mollusk, Surfpool
- [security.md](../solana-dev/security.md) - Security checklist (programs + clients)
- [resources.md](../solana-dev/resources.md) - Core Solana resources

---

## Task Routing Guide

| User asks about... | Primary skill file(s) |
|--------------------|----------------------|
| What are cNFTs? | bubblegum-overview.md |
| How does compression work? | bubblegum-overview.md |
| Create a merkle tree | tree-creation.md |
| Tree depth/canopy | tree-creation.md |
| Mint a cNFT | minting.md |
| Mint to collection | minting.md |
| Transfer cNFT | transferring.md |
| Delegate cNFT | transferring.md |
| Freeze/thaw cNFT | transferring.md |
| Soulbound cNFT | transferring.md |
| Update metadata | updating-burning.md |
| Burn cNFT | updating-burning.md |
| Verify collection | collection-verification.md |
| Verify creators | collection-verification.md |
| Fetch cNFT by owner | das-api.md |
| Get asset proof | das-api.md |
| getAssetWithProof | das-api.md |
| DAS API errors | das-api.md |
| RPC providers | das-api.md |
| Bubblegum V2 vs V1 | bubblegum-overview.md |
| **Anchor program** | solana-dev → programs-anchor.md |
| **Pinocchio program** | solana-dev → programs-pinocchio.md |
| **Program testing** | solana-dev → testing.md |

---

## Commands

| Command | Description |
|---------|-------------|
| /create-tree | Create a new Bubblegum V2 merkle tree |
| /mint-cnft | Mint a compressed NFT |
| /fetch-cnfts | Fetch cNFTs by owner, collection, or asset ID |
| /quick-commit | Quick commit with conventional messages |

## Agents

| Agent | Purpose |
|-------|---------|
| **cnft-architect** | cNFT architecture, tree design, collection strategy |
| **cnft-builder** | cNFT implementation, minting, transferring, burning |
| **das-engineer** | DAS API integration, fetching, proof management |
| **tech-docs-writer** | README files, API docs, integration guides |
