---
name: gen-migration
description: End-to-end guided workflow for a complete Solana program migration. Chains IDL analysis → strategy selection → code generation → security review → deployment plan in one cohesive session.
usage: /gen-migration
---

# /gen-migration — Full Migration Workflow

## Purpose

A guided, end-to-end workflow for developers who need to ship a complete, production-safe program upgrade. This command chains all skill files in the correct order for a full migration project.

## Trigger

Activate when the user:
- Types `/gen-migration`
- Asks for "a complete migration plan" or "help upgrading my program"
- Wants to go from "IDLs → deployed upgrade" in one session

## Full Guided Workflow

### Stage 1 — Gather Context

Collect all required information up front:

```
Let's plan your program upgrade end-to-end. I'll need a few things:

1. 📄 **Old IDL** (currently deployed): paste the JSON or file path
2. 📄 **New IDL** (planned upgrade): paste the JSON or file path
3. 📊 **Account counts**: approximately how many of each account type exist on mainnet?
4. 🔐 **Upgrade authority**: hot wallet / Ledger / Squads multisig?
5. ⏰ **Timeline**: is this urgent (security fix) or a planned feature release?
6. 🌐 **Network**: devnet → mainnet, or mainnet directly?
```

Do not advance to Stage 2 until all 6 items are answered.

### Stage 2 — IDL Analysis

Load [idl-analysis.md](../skill/idl-analysis.md).

Run the full diff analysis and produce the structured report (same format as `/diff-idl`).
Present the report, then confirm: *"Does this match your expectations?"* before continuing.

### Stage 3 — Strategy Decision

Based on analysis results, recommend a migration strategy with clear reasoning:

```
Based on your analysis:
  • <N> accounts need migration
  • Max account count: ~<K> accounts
  • Timeline: [urgent / planned]

Recommended strategy: [Eager / Lazy]
Reason: [1–2 concrete sentences]

Shall I proceed with this strategy, or would you like to discuss alternatives?
```

Wait for explicit confirmation before generating code.

### Stage 4 — Code Generation

**If Eager**: Load [eager-migration.md](../skill/eager-migration.md).
Generate:
1. The Anchor `migrate` instruction (Rust) — using their exact struct/field names
2. The TypeScript batch migration script — pre-configured with their program ID
3. The exact `memcmp` offset for their version field

**If Lazy**: Load [lazy-migration.md](../skill/lazy-migration.md).
Generate:
1. Updated account struct with `version: u8` added correctly
2. `migrate_if_needed()` function with their specific new field initializations
3. Updated accounts constraint for each instruction that touches the account

Present the code in clearly labeled sections. Ask: *"Does the generated code look correct?"*

### Stage 5 — Security Review

Load [security.md](../skill/security.md).

Walk through the relevant items from the pre-flight checklist:

```
🔐 Security Review
──────────────────
Upgrade authority: [their current setup]
Status: [🔴 Hot wallet / 🟡 Hardware / 🟢 Squads v4]

[If not Squads]: ⚠️ Before mainnet deployment, I strongly recommend transferring
upgrade authority to a Squads v4 multisig. Here's how: [provide steps]

Pre-flight checklist for your scenario:
✅ [item 1]
✅ [item 2]
⬜ [item 3 — action needed]
```

### Stage 6 — Deployment Plan

Load [deployment.md](../skill/deployment.md).

Produce a numbered, copy-paste-ready deployment plan:

```
📦 Deployment Plan for <program_name> v<old> → v<new>
══════════════════════════════════════════════════════

Pre-deploy (run now)
  1. anchor build --verifiable
  2. anchor test --skip-build  (must pass)
  3. DRY_RUN=true npx ts-node scripts/migrate.ts  (review output)

Deploy
  4. solana program write-buffer ./target/deploy/<program>.so
     → Note the buffer address
  5. [If Squads]: solana program set-buffer-authority <BUFFER> \
       --new-buffer-authority <VAULT>
  6. [Squads]: Create upgrade proposal at app.squads.so
     → Attach program ID + buffer address
  7. [After approval]: Execute upgrade from Squads UI

Post-deploy
  8. solana program show <PROGRAM_ID>  (verify hash)
  9. RPC_URL=$MAINNET npx ts-node scripts/migrate.ts  (if eager)
  10. solana program close --buffers  (reclaim rent)

Verify
  11. Fetch and decode 5 random migrated accounts
  12. Check program error logs for 30 min post-upgrade
  13. ✅ Done

Rollback (if needed)
  • solana program write-buffer ./target/deploy/<program>_v<old>.so
  • solana program upgrade <ROLLBACK_BUFFER> <PROGRAM_ID>
══════════════════════════════════════════════════════
```

### Stage 7 — Test Coverage

Load [testing.md](../skill/testing.md).

Generate:
1. LiteSVM migration test specific to their account layout
2. Discriminator regression test (using their account names)
3. GitHub Actions CI snippet

---

## Progress Tracking

At each stage transition, show:

```
Progress: [Stage 2/7] ██░░░░░ IDL Analysis complete
```

This helps the user understand where they are in the workflow.

## Completion Summary

At the end of Stage 7, provide:

```
✅ Migration Workflow Complete

Generated:
  □ IDL analysis report
  □ [Eager/Lazy] migration code (Rust + TypeScript)
  □ Security review with pre-flight checklist
  □ Numbered deployment plan
  □ LiteSVM tests + CI config

Next: Run `anchor test` to verify the migration instruction, then
      proceed to devnet deployment following the plan above.
```
