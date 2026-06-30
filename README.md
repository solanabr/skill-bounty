# Quasar Skill

Agent Skill for developing [**Quasar** Solana programs](https://github.com/blueshift-gg/quasar).
It routes your task to specialized agents:

- **Program** — write/modify Quasar program code (instructions, accounts, state, handlers)
- **Rust Client** — QuasarSVM integration tests + generated Rust client
- **TSC Client** — `@solana/web3.js` v3 SDK + TypeScript tests
- **Security** — a 13-pass adversarial review of the program source that writes a
  severity-classified markdown report to `audit/`

## The problem it solves

Quasar is a rapidly evolving, low-level Solana program framework with its own zero-copy account
model, validation macros, IDL generation, and generated clients. Builders still need to apply its
framework-specific safety semantics correctly and keep program code, generated Rust/TypeScript
clients, and tests synchronized as APIs change.

This skill gives a coding agent the Quasar-specific knowledge to (1) write idiomatic program
code with the right safety checks, (2) keep the Rust and `@solana/web3.js` v3 clients + tests in
lockstep with the program, and (3) run a deep, 13-pass adversarial security review before you
deploy — covering 105 known attack vectors plus access control, math precision, invariants,
Token-2022, lamport mechanics, and more, with a severity-classified report and concrete fixes.

## Compatibility

The guidance is verified against Quasar commit
[`37e8a6b48192cc44ab6c8b74cdd83d84c345575c`](https://github.com/blueshift-gg/quasar/commit/37e8a6b48192cc44ab6c8b74cdd83d84c345575c)
from June 28, 2026. Quasar is beta software; re-check framework APIs when targeting another
revision.

## Why this is distinct

The Solana AI Kit already includes quarantined Quasar reference material through its QuickNode
Anchor integration. This skill adds executable, Quasar-specific workflows: program authoring,
QuasarSVM tests, generated-client synchronization, and a 13-pass framework-aware security review.
It complements those reference files instead of duplicating them.

## Install

### Installer script

```bash
# project-local -> ./.claude/skills/quasar
./install.sh

# global -> ~/.claude/skills/quasar
./install.sh -g
```

### Or via the `skills` CLI

Use the [`skills`](https://github.com/vercel-labs/skills) CLI via `npx`:

```bash
# Claude Code, project-local -> ./.claude/skills/
npx skills add Sniezka1927/quasarmaxxing -a claude-code

# Codex, project-local -> ./.agents/skills/
npx skills add Sniezka1927/quasarmaxxing -a codex

# Codex, global -> ~/.codex/skills/
npx skills add Sniezka1927/quasarmaxxing -a codex -g
```

## Usage

Once installed, the skill auto-routes on prompts like:

- "add an instruction to the program" → Program agent
- "write integration tests" → Rust Client / TSC Client agents
- "generate the web3js SDK" → TSC Client agent
- "security review" / "audit" → 13-pass security review (writes `audit/<report>.md`)

The entry point is [`skill/SKILL.md`](./skill/SKILL.md); focused agent instructions live in
[`skill/agents/`](./skill/agents).

## License

MIT — see [LICENSE](./LICENSE).
