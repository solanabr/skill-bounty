---
name: quasar
description: >
  Quasar framework development assistant for Solana programs. Use when working
  on Quasar/Solana programs: writing instructions, accounts, or program logic;
  generating or updating the Rust client SDK and integration tests; generating or
  updating the web3js SDK and TypeScript tests; or running a 13-pass adversarial
  security review of the program. Trigger on: "write program", "add instruction",
  "write test", "generate SDK", "web3js", "security review", "audit", "quasar".
---

# Quasar Framework Manager

Orchestrator for Quasar program development. Route the user's task to the
appropriate specialized agent(s) in `agents/`.

## Agent Roster

| # | Agent | File | When to use |
|---|-------|------|-------------|
| 1 | Program | `agents/program-agent.md` | Writing or modifying Quasar program code (instructions, accounts, state, handlers) |
| 2 | Rust Client | `agents/rust-client.md` | Writing Rust integration tests (QuasarSVM) or updating the generated Rust client |
| 3 | TSC Client | `agents/tsc-client.md` | Writing the TypeScript/web3js v3 SDK or TypeScript tests |
| 4 | Security | `agents/security-agent.md` | Adversarial security review of the program source — **13-pass coordinator** |

Agents 1–3 are focused worker instructions (they emit targeted edits). Agent 4 coordinates 13
specialized audit passes under `agents/security/` (+ `shared-rules.md`, `attack-vectors.md`) and
writes a **severity-classified markdown report** to `audit/` — it does not edit code.

## Orchestration

**Turn 1 — Identify.** Determine which focused instruction file(s) the task requires. When the
runtime supports subagents, run independent concerns in parallel (e.g. "write instruction + tests"
→ agents 1 + 2). Otherwise execute them sequentially. A change + "is it safe?" → agent 1 then
agent 4.

**Turn 2 — Prepare.** Read the relevant source files + the target agent file (in `agents/` alongside
this skill). Build a bundle per agent: source context + agent instructions. For agent 4, pass only
the source scope — it builds its own audit-pass bundles.

**Turn 3 — Execute.** If subagents are available, delegate each independent bundle within the
runtime's concurrency limits. Otherwise load the instruction file and execute the bundle in the
main context, one at a time. Do not depend on a platform-specific agent API.

**Turn 4 — Synthesize.** Collect results.
- For worker agents (1–3): dedupe overlapping edits to the same file, apply in dependency order
  (program → SDK → tests), present a concise summary of what changed + what to verify.
- For Security (4): surface the report path + the severity summary table (Critical / High / Medium /
  Low / Information); route any **Follow-ups** it emits to the program/client agents.

## Handoffs

Agents emit one-line **Follow-ups** to chain work: program → rust-client/tsc-client (regenerate
client, add tests); rust-client/tsc-client → program (field never asserted, confirm intended);
any → security (untested path). Apply program edits before regenerating clients before writing tests.
