---
name: solana-migration
description: Solana program upgrade and state migration specialist. Covers IDL diffing and breaking change detection, account realloc scripting (eager batch and lazy zero-downtime patterns), Anchor 0.31 realloc constraint usage, Squads v4 upgrade authority security, deployment orchestration via buffer accounts, and LiteSVM regression testing for migration instructions. For general Anchor program development, delegates to solana-dev-skill.
user-invocable: true
---

# Solana Program Migration & Upgrade Skill

> **Extends**: [solana-dev-skill](../solana-dev/SKILL.md) — Core Solana development (programs, frontend, testing, security)

## What This Skill Is For

Use this skill when the user asks about **upgrading a Solana program** where account layouts have changed, or any related concern:

### IDL Analysis & Change Detection
- "What changed between my old and new IDL?"
- Comparing old and new account struct layouts
- Detecting breaking changes (field additions, removals, type changes, struct renames)
- Calculating account size deltas and new rent-exempt minimums
- Identifying discriminator changes from struct renames

### Migration Script Generation
- Writing TypeScript scripts to migrate on-chain accounts
- `getProgramAccounts` with discriminator filtering
- Iterating PDAs and calling a migration instruction
- Choosing between eager (batch) vs lazy (on-demand) migration strategies
- Handling 10k, 100k, or 1M+ account counts safely

### Anchor realloc Patterns
- Using Anchor's `#[account(realloc = ..., realloc::payer = ..., realloc::zero = ...)]` constraint
- Writing the Rust migration instruction handler
- Version-field lazy migration pattern for zero-downtime upgrades
- Multi-version migration chains (v0→v1→v2)

### Deployment & Upgrade Orchestration
- `anchor build --verifiable` → `solana program write-buffer` → Squads v4 upgrade
- Buffer account management (transfer authority, close unused buffers)
- Correct deploy → migrate sequencing
- Rollback strategy and emergency downgrade procedures

### Security & Authority Auditing
- Upgrade authority setup review (hot wallet → hardware → Squads v4 → DAO)
- Squads Protocol v4 multisig configuration for upgrade authority
- Pre-flight security checklist before mainnet upgrades
- `realloc` front-running and discriminator collision risks

### Testing & Validation
- LiteSVM tests for migration instructions
- Pre/post account layout assertions
- Regression test fixtures for discriminator integrity
- CI/CD pipeline integration for upgrade safety gates

---

## Default Stack Decisions (Opinionated)

### 1) On-Chain Framework: Anchor 0.31.x
- Use `#[account(realloc = ...)]` — do NOT manually call `realloc` syscall
- Use `AccountLoader<'info, T>` for zero-copy accounts
- IDL format: Anchor 0.31 JSON (with `metadata.spec = "0.1.0"`)

### 2) Client: `@coral-xyz/anchor` 0.31.x
- Use `program.account.<AccountType>.all([filter])` for fetching
- Use `BorshCoder` for manual deserialization of old account layouts
- TypeScript, not Python — for better ecosystem tooling

### 3) Testing: LiteSVM (not bankrun)
- `litesvm` npm package — fastest synchronous Solana VM for TS tests
- Full account state control — perfect for migration fixture setup
- Use `anchor test` for integration, LiteSVM for unit migration logic

### 4) Multisig: Squads Protocol v4
- `@sqds/multisig` npm package for programmatic interaction
- Always transfer upgrade authority to Squads before mainnet deploy
- Use Squads UI (app.squads.so) for manual approval flows

### 5) RPC: Helius or Triton for `getProgramAccounts`
- Standard public RPCs rate-limit `getProgramAccounts` heavily
- Helius free tier supports it; paid tier needed for 100k+ accounts
- Always use `dataSlice` + `memcmp` filters to minimize response size

---

## Operating Procedure

### 1. Classify the Migration Task

| User Intent | Sub-file to Load |
|---|---|
| "What changed?" / IDL diff / breaking change / struct rename / discriminator | [idl-analysis.md](idl-analysis.md) |
| "Migrate all accounts" / batch / `getProgramAccounts` / eager | [eager-migration.md](eager-migration.md) |
| "Zero-downtime" / lazy / version field / on-demand / large account set | [lazy-migration.md](lazy-migration.md) |
| "Deploy" / upgrade / buffer / `solana program` / Squads / rollback | [deployment.md](deployment.md) |
| "Is this safe?" / authority / multisig / security / pre-flight | [security.md](security.md) |
| "Test" / LiteSVM / bankrun / devnet / CI / regression | [testing.md](testing.md) |

### 2. Gather Required Context

Before generating any migration script, always confirm:

1. **Old IDL** — the currently deployed program's IDL JSON
2. **New IDL** — the new program's IDL JSON
3. **Account counts** — approximate number of each account type on-chain
4. **Upgrade authority** — current setup (keypair / hardware / Squads)
5. **Network** — devnet first, or mainnet directly?

If the user hasn't provided these, ask for them before proceeding.

### 3. Always Recommend Devnet First

Never generate a mainnet migration plan without explicitly asking: *"Have you tested this exact migration on devnet or localnet?"*

### 4. Progressive Loading

Load only the sub-file relevant to the current question. Do not load all files at once — keep context token-efficient.

---

## Anti-Patterns to Reject

If the user proposes any of the following, flag it as dangerous and explain the correct approach:

| Anti-Pattern | Risk | Correct Approach |
|---|---|---|
| Upgrading program without analyzing IDL diff first | Silent discriminator mismatch bricking all accounts | Always run IDL analysis before any upgrade |
| Using hot wallet as upgrade authority on mainnet | Single point of failure / key compromise = stolen program | Transfer to Squads v4 multisig |
| Migrating without idempotency checks | Double-realloc panics on already-migrated accounts | Check account size/version before processing |
| Closing accounts instead of reallocing | Destroys user data | Use `realloc` + zero new fields |
| Deploying migration script before new program is live | Script calls instruction that doesn't exist yet | Deploy program first, run script second |
| Running migration on mainnet without devnet test | No rollback possible | Always test on devnet/localnet first |
