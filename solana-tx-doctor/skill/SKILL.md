---
name: solana-tx-doctor
description: >-
  Diagnose and fix Solana transactions. Use when a transaction fails, errors,
  gets dropped, or won't land — to decode error codes (runtime, Anchor, SPL
  Token), simulate before sending, read program logs, tune the compute budget
  and priority fees, manage blockhashes, and retry/confirm reliably. Covers
  @solana/web3.js, @solana/kit, and the Solana CLI (2026 stack).
---

# Solana Tx Doctor

The single most common Solana question is *"why did my transaction fail — or
why won't it land?"*. This skill turns that into a fast, deterministic workflow:
**reproduce → simulate → decode → fix → land**.

## When to use this skill

Reach for it whenever you see any of:

- A transaction that **reverts** with a hex code (`custom program error: 0x...`)
  or a named error.
- A transaction that is **dropped / never confirms** ("Transaction was not
  confirmed", blockhash expired, timed out).
- "Slippage", "insufficient funds for rent", "account already in use",
  signature/account errors.
- Transactions that fail only **under load** (congestion) — a fees / compute
  problem.

## Diagnostic workflow (always follow this order)

1. **Reproduce safely.** Re-run the transaction through `simulateTransaction`
   (never spend lamports to debug). → `simulate-and-logs.md`
2. **Read the logs.** Program logs almost always name the failing instruction
   and the error. → `simulate-and-logs.md`
3. **Decode the error.** Map the runtime / Anchor / SPL / custom code to a
   human cause. → `diagnose-errors.md`
4. **Match a known failure** and apply its fix. → `common-failures.md`
5. **If it simulates fine but won't land**, it's a fees/compute/blockhash issue.
   → `landing-transactions.md`
6. **Before resending**, run the pre-flight checklist. → `preflight-checklist.md`

## Routing table

| If the task is about… | Open |
|---|---|
| Decoding an error code or message (runtime, Anchor `0x1770+`, SPL Token, custom) | `diagnose-errors.md` |
| Simulating a tx and interpreting program logs / compute usage | `simulate-and-logs.md` |
| Priority fees, compute-unit limit/price, blockhash, retries, confirmation, Jito | `landing-transactions.md` |
| A specific symptom → cause → fix lookup | `common-failures.md` |
| A checklist to validate a transaction before sending | `preflight-checklist.md` |
| Official docs, RPC references, explorers, tools | `resources.md` |

## Hard rules

- **Never debug on mainnet by sending.** Always `simulateTransaction` first
  (with `sigVerify: false`, `replaceRecentBlockhash: true` when you just want
  logs).
- **Never invent error codes.** If a code is unknown, fetch the program's IDL or
  source; for Anchor, codes start at `6000` (`0x1770`).
- Prefer fixing the **root cause** (account/data/compute) over blindly bumping
  fees.

## Optional helpers

- `agents/tx-doctor.md` — a focused sub-agent persona for end-to-end triage.
- `commands/diagnose-tx.md` — a `/diagnose-tx <signature|base64>` workflow.
