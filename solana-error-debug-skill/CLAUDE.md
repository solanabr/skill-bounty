# Solana Error Debugging Skill

Addon for solana-ai-kit. Extends solana-dev-skill with error code reference and client-side decoding patterns.

> **Extends**: [solana-dev-skill](../solana-dev/SKILL.md) — Core Solana development skill

## Entry Point

Always load [skill/SKILL.md](skill/SKILL.md) first. It contains the task routing table, default stack decisions, and operating procedure.

## When to Load Skill Files

### error-reference.md

Load this when the user asks about:

- A specific error code (`Custom(6004)`, `ConstraintSeeds`, `AccountNotInitialized`)
- Decoding an `InstructionError` from an RPC response
- Anchor constraint/account/user error ranges
- Built-in program errors (System Program, Token Program, BPF Loader)
- CPI error propagation (nested instructions)
- Transaction-level errors (`BlockhashNotFound`, `InsufficientFundsForRent`)
- `solana logs` output and Anchor log format

Do NOT load for: client-side catch/try patterns, React component error handling, simulation.

### client-decoding.md

Load this when the user asks about:

- Catching `SendTransactionError` in TypeScript
- Parsing the `.message` string from a failed transaction
- Decoding `Custom(N)` using a program IDL
- Simulating before sending (`simulateTransaction`)
- Extracting Anchor errors from simulation logs
- Building user-friendly error displays in React
- `useMutation` patterns with wallet-adapter

Do NOT load for: error code lookup, Anchor constraint tables, CPI propagation.

## Task Routing (Quick Reference)

| User says... | Read first |
|---|---|
| "What does Custom(N) mean?" | `skill/SKILL.md` → `skill/error-reference.md` |
| "My transaction failed, help debug" | `skill/SKILL.md` → `skill/error-reference.md` |
| "Catch errors in React" | `skill/SKILL.md` → `skill/client-decoding.md` |
| "Simulate before sending" | `skill/SKILL.md` → `skill/client-decoding.md` |
| "Write error enums in Anchor" | Delegate to `../solana-dev/programs-anchor.md` |

## Line Budget

| File | Lines | Purpose |
|------|-------|---------|
| skill/SKILL.md | 115 | Entry hub, routing, default stack |
| skill/error-reference.md | 256 | Error code taxonomy and lookup |
| skill/client-decoding.md | 350 | TypeScript/React error handling |

## File Structure

```
skill/
  SKILL.md              Entry point with task routing
  error-reference.md    Error code reference
  client-decoding.md    Client-side decoding patterns
```
