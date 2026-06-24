---
name: solana-error-debug
description: Decode, handle, and prevent Solana transaction errors. Extends solana-dev-skill with patterns for decoding InstructionError codes, catching errors in TypeScript clients, reading program logs, and designing robust error enums. For program development, delegates to core solana-dev skill.
user-invocable: true
---

# Solana Error Debugging Skill

> **Extends**: [solana-dev-skill](../../solana-dev/SKILL.md) — Core Solana development (programs, frontend, testing, security)

## What This Skill Is For

Use this skill when the user asks for:

### Error Decoding
- "What does Custom(6004) mean?"
- "Why did my transaction fail with ConstraintSeeds?"
- Decode built-in program errors (System, Token, BPF Loader)
- Map `InstructionError` from RPC response to source code

### Client-Side Error Handling
- Catch and decode errors in TypeScript / React
- Extract error details from `SendTransactionError`
- Show user-friendly error messages in dApp UIs
- Handle wallet adapter errors (Phantom, Solflare)

### Simulation & Prevention
- Simulate transactions before sending
- Estimate CU consumption from simulation
- Design `#[error_code]` enums with meaningful messages
- Test that code paths produce correct errors

### Program Development (Delegate to Core Skill)
- For Anchor programs → [programs-anchor.md](../../solana-dev/programs-anchor.md)
- For Pinocchio programs → [programs-pinocchio.md](../../solana-dev/programs-pinocchio.md)
- For testing → [testing.md](../../solana-dev/testing.md)

## Default Stack Decisions (Opinionated)

### 1) Client: @solana/kit 2.0+ (primary)
- `@solana/kit` for transaction building and sending
- `@solana/react` for React hooks
- Fallback to web3.js 1.x where specified

### 2) Programs: Anchor 1.0
- `#[error_code]` enums with `#[msg(...)]`
- `require!` for guards, `err!` for complex conditions

### 3) Error Source Mapping
- Primary: RPC `getTransaction` response → `meta.err`
- Fallback: `simulateTransaction` → `value.err` + `value.logs`
- Logs: `solana logs <PROGRAM_ID> --url <cluster>`

## Operating Procedure

### 1. Classify the Error Layer

| Layer | Examples | Skill File |
|-------|----------|------------|
| Error code lookup | `Custom(N)`, `ConstraintSeeds`, built-in errors | [error-reference.md](error-reference.md) |
| Client error handling | Catch tx errors, decode in TypeScript, UI messages | [client-decoding.md](client-decoding.md) |
| Program-level (Anchor) | Writing error enums, require! patterns | ../../solana-dev/programs-anchor.md |

### 2. Apply the Right Pattern

**For a failing transaction (signature known):**
1. Fetch via `getTransaction` → extract `meta.err`
2. Check `meta.logMessages` for Anchor error annotations
3. Look up error code in [error-reference.md](error-reference.md)
4. Map to source: `#[error_code]` enum or constraint struct

**For a transaction that hasn't been sent yet:**
1. Simulate via `simulateTransaction`
2. Read `value.err` and `value.logs`
3. Apply same decoding as above
4. Fix and re-simulate before sending

**For client-side error display:**
1. Wrap `sendAndConfirmTransaction` / `.rpc()` in try/catch
2. Extract error code from thrown exception
3. Map to user-facing message in UI

### 3. Deliverables

When debugging, provide:
- Error code + name + human-readable explanation
- File:line pointer to the source that produced the error
- Likely root cause (one paragraph)
- Actionable fix with code snippet

## Progressive Disclosure (Read When Needed)

### Error Debugging Skill (This Addon)
- [error-reference.md](error-reference.md) — Complete error code reference: Anchor constraints, account errors, user custom codes, built-in program errors, CPI propagation
- [client-decoding.md](client-decoding.md) — TypeScript/React error handling: catch patterns, simulation, IDL-based decoding, user-friendly error display

### Core Solana Dev Skills (from solana-dev-skill)
> Provided by [solana-dev-skill](../../solana-dev/SKILL.md) — install if not present

- [programs-anchor.md](../../solana-dev/programs-anchor.md) — Anchor framework, `#[error_code]`, `require!`
- [testing.md](../../solana-dev/testing.md) — LiteSVM, Mollusk, Surfpool
- [security.md](../../solana-dev/security.md) — Common failure categories

## Task Routing Guide

| User asks about... | Primary skill file |
|--------------------|-------------------|
| Decode a specific error code | error-reference.md |
| Transaction failed, help debug | error-reference.md → client-decoding.md |
| Catch errors in React/TypeScript | client-decoding.md |
| Simulation before sending | client-decoding.md |
| Write error enums in Anchor | ../../solana-dev/programs-anchor.md |
| CU estimation | client-decoding.md |
| solana logs, Anchor log format | error-reference.md |
| Built-in Token / System program errors | error-reference.md |