---
name: solana-rwa
description: Real-World-Asset (RWA) tokenization and distribution on Solana. Covers Token-2022 / Token Extensions for compliant assets (transfer hooks, permanent delegate, default-frozen, confidential transfer, interest-bearing, metadata), KYC/allowlist transfer-gating, slot-pinned holder snapshots, dividend/coupon/yield distribution engines (pro-rata push and Merkle claim), distributor treasury/PDA design with Squads multisig, on-chain memo receipts and audit reconciliation, and the legal/compliance surface that maps to code. For raw Anchor/Pinocchio program scaffolding, delegates to the core solana-dev skill.
user-invocable: true
---

# Solana RWA Tokenization & Distribution Skill

> **Extends**: [solana-dev-skill](https://github.com/solana-foundation/solana-dev-skill) — Core Solana development (programs, frontend, testing, security). This addon owns the RWA-specific design; it delegates generic program scaffolding to the core skill.

## What This Skill Is For

Use this skill when the user is building, operating, or auditing a tokenized real-world asset on Solana and needs to:

### Issue a compliant asset token
- Pick the right **Token-2022 / Token Extensions** for a tokenized Treasury, fund share, stablecoin, real-estate SPV, private-credit note, or commodity
- Set up **transfer hooks** for allowlist / KYC gating, **default account state = frozen** for approve-before-hold onboarding, **permanent delegate** for clawback / forced-transfer, **confidential transfer** for private balances, **interest-bearing** for yield-accruing units, and **metadata pointer** for disclosures
- Decide what belongs on-chain vs. in the off-chain transfer agent / registrar

### Snapshot holders
- Build a **slot-pinned holder snapshot** of a mint (legacy SPL *and* Token-2022) for a dividend, governance, or rebalancing event
- Filter out the issuer, treasury, contracts, and zero balances; export deterministic CSV/JSON

### Distribute value to holders
- Choose between **pro-rata push** (issuer sends a stablecoin coupon/dividend to every holder) and a **Merkle claim distributor** (holders claim, gas-efficient, reclaim of unclaimed)
- Batch transfers within compute/size limits, make runs **idempotent** (no double-pays on retry), and produce **on-chain memo receipts** + a reconcilable manifest

### Design the distributor treasury
- **PDA-owned treasury**, authority separation, **Squads multisig** control, top-up and accounting patterns

### Stay inside the regulatory lines
- Map **securities framing** (Reg D 506(c) / Reg S, accreditation, lock-ups, transfer restrictions) onto the *code-level* controls that enforce them — and know where the skill stops and licensed counsel begins

### Program development (delegate to core skill)
- For the on-chain **transfer-hook program** or **claim/distributor program** in Anchor → `solana-dev → programs-anchor.md`
- For a CU-optimized program in Pinocchio → `solana-dev → programs-pinocchio.md`
- For IDL/codegen → `solana-dev → idl-codegen.md`

---

## Hard Rules (read before anything else)

1. **This skill is not legal, tax, or investment advice.** RWA issuance is a regulated securities activity in most jurisdictions. Every design decision that touches who can hold, transfer, or earn must be reviewed by qualified counsel for the relevant jurisdictions. The skill produces *engineering controls*; it does not opine on whether an offering is lawful. See [legal-compliance.md](legal-compliance.md).
2. **Never put PII on-chain.** KYC identity lives off-chain with the transfer agent / registrar. On-chain you store only a derived allowlist (account is permitted: yes/no) and opaque references. See [compliance-gating.md](compliance-gating.md).
3. **Holder data is sensitive.** Snapshots and distribution manifests can contain wallet→balance maps that deanonymize investors. Treat them like a cap table: keep them out of git (`.gitignore` ships pre-configured), and don't paste them into third-party services.
4. **Token program is immutable per mint.** A mint is either legacy SPL Token *or* Token-2022 — you cannot migrate in place. Extensions must be chosen and initialized **at mint creation**; most cannot be added later. Decide before you deploy. See [token-2022-rwa.md](token-2022-rwa.md).
5. **Test value flows on a fork before mainnet.** Use Surfpool / a mainnet fork to dry-run a distribution against the real holder set. A buggy distribution moves real money to real wallets and cannot be undone.

---

## Operating Procedure

### 1. Classify the task

| The user is... | Start here |
|----------------|-----------|
| Choosing a token standard / extensions for an RWA | [token-2022-rwa.md](token-2022-rwa.md) |
| Building KYC/allowlist transfer gating or clawback | [compliance-gating.md](compliance-gating.md) |
| Snapshotting holders for an event | [holder-snapshot.md](holder-snapshot.md) |
| Deciding *how* to distribute (push vs claim) | [distributions.md](distributions.md) |
| Implementing a Merkle claim distributor | [merkle-distributor.md](merkle-distributor.md) |
| Designing the distributor treasury / authority model | [treasury-pda.md](treasury-pda.md) |
| Producing receipts / reconciling a run / reporting | [receipts-audit.md](receipts-audit.md) |
| Asking about securities structure ↔ code | [legal-compliance.md](legal-compliance.md) |
| Writing the on-chain program | `solana-dev → programs-anchor.md` |

### 2. Pick the right agent

| Task type | Agent | Model |
|-----------|-------|-------|
| Issuance/distribution architecture, standard selection | [rwa-architect](../agents/rwa-architect.md) | opus |
| Snapshot + distribution implementation & scripts | [distribution-engineer](../agents/distribution-engineer.md) | sonnet |
| Compliance-control mapping, allowlist/clawback design | [compliance-advisor](../agents/compliance-advisor.md) | sonnet |

### 3. Default stack decisions (opinionated, current to 2026)

- **Token standard**: Token-2022 (Token Extensions) for any asset that needs compliance controls. Legacy SPL Token only for an asset with genuinely no transfer restrictions (rare for RWA).
- **Compliance gating**: Transfer Hook + Default Account State (frozen) for allowlist enforcement; Permanent Delegate for clawback/forced transfer. Prefer a hook that reads an **allowlist account / registry program** you control over hard-coding addresses.
- **Snapshots**: `getProgramAccounts` against the token program with `dataSize` + `mint` `memcmp` filters, pinned to a finalized slot. Paginate via RPC that supports it (Helius/Triton); never trust a single unpaginated call on a large mint.
- **Distribution**: ≤ ~5k recipients and you control timing → **pro-rata push** in stablecoin batches. > ~5k, public claim, or unknown claim rate → **Merkle claim distributor** (Jito-distributor lineage). See [distributions.md](distributions.md) for the decision table.
- **Treasury**: PDA-owned ATA, controlled by a **Squads** multisig; never a single hot key for a treasury that holds investor funds.
- **Stablecoin for payouts**: USDC (or the issuer's regulated stablecoin). Always create the recipient ATA idempotently and confirm settlement on-chain.

### 4. Two-strike rule

If a snapshot, build, or distribution dry-run fails twice on the same issue: **STOP**, surface the exact error and the proposed change, and ask. Never loop a distribution script that is moving funds.

### 5. Deliverables

When implementing, provide: exact files changed, dependency versions, the dry-run command + its output, the slot/commitment the snapshot was pinned to, and the reconciliation summary (expected vs. sent vs. unclaimed).

---

## Progressive Disclosure (read when needed)

### RWA-specific skills (this addon)

| File | Covers |
|------|--------|
| [token-2022-rwa.md](token-2022-rwa.md) | Token Extensions decision matrix for RWA; init order; what can/can't be added later |
| [compliance-gating.md](compliance-gating.md) | Transfer-hook allowlist, default-frozen onboarding, permanent-delegate clawback, sanctions/jurisdiction screening |
| [holder-snapshot.md](holder-snapshot.md) | Slot-pinned snapshots, T22 vs legacy account layouts, pagination, exclusions, exports |
| [distributions.md](distributions.md) | Push vs claim decision, batching, idempotency, partial-failure recovery |
| [merkle-distributor.md](merkle-distributor.md) | Tree construction, claim program design, proof generation, reclaim, Jito/Streamflow/TokenTable lineage |
| [treasury-pda.md](treasury-pda.md) | Distributor PDA & ATA design, authority separation, Squads multisig, accounting |
| [receipts-audit.md](receipts-audit.md) | On-chain memo receipts, manifests, reconciliation, investor reporting |
| [legal-compliance.md](legal-compliance.md) | Reg D/S framing, accreditation, lock-ups, transfer restrictions ↔ code (not legal advice) |
| [resources.md](resources.md) | Curated SDKs, programs, standards, and reference docs |

### Core Solana skills (from solana-dev-skill)

> Provided by [solana-dev-skill](https://github.com/solana-foundation/solana-dev-skill) — install alongside if not present.

| File | Covers |
|------|--------|
| `solana-dev → programs-anchor.md` | Anchor programs (transfer-hook program, claim/distributor program) |
| `solana-dev → programs-pinocchio.md` | Pinocchio high-performance programs |
| `solana-dev → idl-codegen.md` | IDL generation and client codegen |
| `solana-dev → testing.md` | LiteSVM, Mollusk, Surfpool (fork-test a distribution) |
| `solana-dev → security.md` | Program + client security checklist |
| `solana-dev → frontend-framework-kit.md` | Claim UI / investor dashboard frontends |

---

## Task Routing Guide

| User asks about... | Primary skill file(s) |
|--------------------|----------------------|
| "Which token standard for my tokenized T-bill?" | token-2022-rwa.md |
| Whitelist who can hold my token | compliance-gating.md |
| Force-transfer / clawback a token | compliance-gating.md, token-2022-rwa.md |
| Freeze accounts until KYC | compliance-gating.md |
| Private / confidential balances | token-2022-rwa.md |
| Yield-accruing token units | token-2022-rwa.md |
| Snapshot all holders at a slot | holder-snapshot.md |
| Pay a dividend / coupon / yield | distributions.md |
| Airdrop / claim portal | merkle-distributor.md |
| Recover unclaimed tokens | merkle-distributor.md, receipts-audit.md |
| Treasury / who-can-sign design | treasury-pda.md |
| Multisig for the distributor | treasury-pda.md |
| Prove a distribution happened / reconcile | receipts-audit.md |
| Reg D vs Reg S, accreditation, lock-up | legal-compliance.md |
| **Write the transfer-hook program** | solana-dev → programs-anchor.md |
| **Write the claim program** | solana-dev → programs-anchor.md, merkle-distributor.md |
| **Fork-test the distribution** | solana-dev → testing.md, distributions.md |

---

## Commands

| Command | Description |
|---------|-------------|
| [/snapshot-holders](../commands/snapshot-holders.md) | Build a slot-pinned holder snapshot of a mint (legacy + Token-2022) |
| [/plan-distribution](../commands/plan-distribution.md) | Decide push vs claim, size batches, estimate cost, produce a run plan |
| [/verify-distribution](../commands/verify-distribution.md) | Reconcile an executed distribution against its manifest and on-chain state |

## Agents

| Agent | Purpose |
|-------|---------|
| **rwa-architect** | Standard selection, issuance & distribution architecture, on/off-chain split |
| **distribution-engineer** | Snapshots, distribution scripts, Merkle trees, batching, receipts |
| **compliance-advisor** | Allowlist/clawback design, control↔requirement mapping, screening |
