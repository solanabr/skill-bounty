# Solana Transaction Debugger Skill

Production-grade AI skill for debugging failed Solana transactions, Anchor errors,
RPC/preflight failures, compute budget issues, account constraints, token account
problems, and priority-fee failures.

This skill is designed for the Solana AI Kit bounty. It gives Claude Code, Codex,
and other coding agents a repeatable workflow for turning noisy transaction
failure reports into specific fixes, tests, and user-facing explanations.

## Problem

Solana transaction failures are hard to diagnose because useful evidence is
spread across:

- RPC simulation output
- explorer links
- Anchor custom errors and constraint logs
- transaction message/account indexes
- program logs
- compute unit exhaustion
- token account state
- blockhash, priority fee, and network conditions

Agents often guess from the final error string and miss the actual failing
instruction or account. This skill enforces an evidence-first flow.

## What This Skill Does

- Parses and classifies Solana transaction failures.
- Maps Anchor custom errors to IDL or source definitions.
- Reads logs to identify failing instruction, account, CPI, or constraint.
- Produces minimal fixes for Anchor, native Rust, TypeScript clients, or tests.
- Recommends safe simulation and reproduction commands.
- Explains failures in language suitable for engineers and product users.
- Avoids unsafe advice such as requesting private keys, bypassing wallet
  approvals, or encouraging real mainnet retries before simulation.

## Package Layout

```text
.
|-- agents/
|   |-- anchor-error-analyst.md
|   |-- rpc-transaction-investigator.md
|   `-- solana-tx-debugger.md
|-- commands/
|   |-- diagnose-transaction.md
|   `-- triage-anchor-error.md
|-- rules/
|   `-- solana-debugging-safety.md
|-- skill/
|   |-- SKILL.md
|   |-- anchor-errors.md
|   |-- compute-and-fees.md
|   |-- evidence-checklist.md
|   |-- idl-and-client-mismatch.md
|   |-- native-programs.md
|   |-- token-accounts.md
|   `-- transaction-logs.md
|-- examples/
|   |-- anchor-constraint-seeds.md
|   |-- compute-unit-exceeded.md
|   `-- token-owner-mismatch.md
|-- scripts/
|   `-- validate-structure.js
|-- install.sh
|-- install-custom.sh
|-- SUBMISSION.md
`-- LICENSE
```

## Installation

Install into the default Claude/Codex skills directory:

```bash
./install.sh
```

Install into a custom directory:

```bash
./install-custom.sh ~/.claude/skills/solana-transaction-debugger
```

Validate the package:

```bash
node scripts/validate-structure.js
```

Submission answers for the bounty questionnaire are in
[`SUBMISSION.md`](SUBMISSION.md).

## How To Use

Ask the agent to debug a failed transaction and provide at least one of:

- transaction signature
- explorer link
- simulation result
- program logs
- Anchor error code/name
- failing test output
- relevant IDL and client instruction builder

Example prompt:

```text
Use the Solana transaction debugger skill. This Anchor test fails with
ConstraintSeeds. Here are the logs, IDL, and instruction builder. Find the root
cause and patch the test/client.
```

## Submission Notes

This skill is novel compared with broad Solana developer skills because it
focuses specifically on transaction failure forensics and repair. It can be used
inside day-to-day debugging loops, CI triage, bounty PR review, audit follow-up,
and user support.

## License

MIT.
