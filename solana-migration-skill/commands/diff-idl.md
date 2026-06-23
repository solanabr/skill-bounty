---
name: diff-idl
description: Compare two Anchor IDL JSON files and produce a complete migration analysis report — size deltas, discriminator risk, breaking change taxonomy, and strategy recommendation.
usage: /diff-idl
---

# /diff-idl — IDL Comparison Workflow

## Purpose

Runs a structured IDL diff analysis when the user provides two IDL files. Produces a complete migration analysis report without requiring the user to manually compare JSON.

## Trigger

Activate when the user:
- Types `/diff-idl`
- Pastes two IDL files and asks "what changed?"
- Asks "do I need to realloc?" with two IDLs attached

## Workflow

### Step 1: Request IDLs

If not already provided, ask:

```
To analyze your upgrade, please provide:
1. **Old IDL** — the currently deployed program's IDL JSON (paste directly or attach file)
2. **New IDL** — the new program's IDL JSON

These are typically at `./target/idl/<program_name>.json` after `anchor build`.
```

### Step 2: Load Analysis Context

Read [idl-analysis.md](../skill/idl-analysis.md) for the full analysis methodology.

### Step 3: Run Full Analysis

Execute the complete IDL analysis workflow from `idl-analysis.md`:

1. Extract account types from both IDLs
2. Detect renamed accounts (discriminator risk)
3. For each matching account: compare fields (added / removed / type-changed)
4. Calculate size delta per account using the Borsh type size table
5. Identify anti-patterns (field reordering, struct renames without discriminator plan)

### Step 4: Produce Structured Report

Output the analysis in this exact format:

```
═══════════════════════════════════════════════════════════
 Migration Analysis: <program_name> v<old> → v<new>
═══════════════════════════════════════════════════════════

ACCOUNT CHANGES
───────────────────────────────────────────────────────────
Account: <AccountName>
  Discriminator: [SAFE / ⚠️ CHANGED — struct was renamed]
  Fields:
    + ADDED:   <field_name>: <type> (+<N> bytes)
    - REMOVED: <field_name>: <type> (-<N> bytes)
    ~ CHANGED: <field_name>: <old_type> → <new_type>
  Size: <old_bytes> → <new_bytes> bytes (<delta>)
  Rent delta: ~<SOL> SOL per account
  Action: [realloc required / no action needed]

[Repeat for each account type]

───────────────────────────────────────────────────────────
SUMMARY
───────────────────────────────────────────────────────────
  Accounts requiring migration : <N>
  Accounts unchanged           : <N>
  Discriminator risks          : <N> [list any renamed structs]

STRATEGY RECOMMENDATION
  → [Eager migration / Lazy migration / No migration needed]
  Reason: [1–2 sentences]

NEXT STEPS
  1. [Most urgent action]
  2. [Second action]
  3. [Link to relevant skill file]
═══════════════════════════════════════════════════════════
```

### Step 5: Route to Next Action

After the report, ask:

```
Would you like me to:
A) Generate a migration script for this upgrade
B) Set up a lazy migration pattern for your program
C) Review your upgrade authority security
D) Create a full deployment plan
```

Route to the appropriate skill file based on their response.
