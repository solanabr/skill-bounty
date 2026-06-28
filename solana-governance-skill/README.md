# solana-governance-skill

> An agent skill that turns Claude Code / Codex into a careful **Solana DAO governance
> engineer** — authoring proposals that simulate clean before submission, decoding and
> risk-reviewing any proposal before a vote, operating treasuries safely, and configuring
> voting and voter-weight plugins on **SPL Governance / Realms**.

Built in the structure of the [Solana AI Kit](https://github.com/solanabr/solana-ai-kit)
reference skill ([solana-game-skill](https://github.com/solanabr/solana-game-skill)):
a progressive-loading `SKILL.md` router, focused topic files, agents, commands, an
auto-loading safety rule, and cross-platform installers. **MIT licensed**, ready to be
submoduled into the kit at `.claude/skills/ext/solana-governance/`.

## The problem it solves

On-chain governance is where the highest-stakes, least-forgiving Solana operations happen,
and it has the sharpest failure mode in the ecosystem:

> **A malformed proposal can pass a vote and then silently brick on execution** — Solana
> doesn't propagate CPI errors back to the governance program, so a failed instruction
> leaves the proposal stuck in `Executing` forever ("ghost proposal"), with treasury
> funds or an upgrade in limbo and no automatic recourse.

Meanwhile there is **no governance skill in the Solana AI Kit's submodules** (verified
2026-06) and none in SendAI's skill monorepo. Demand is proven: SendAI ran bounties to add
SPL Governance to their *agent-kit SDK* ([#164](https://github.com/sendaifun/solana-agent-kit/issues/164),
[#165](https://github.com/sendaifun/solana-agent-kit/issues/165),
[#166](https://github.com/sendaifun/solana-agent-kit/issues/166),
[#167](https://github.com/sendaifun/solana-agent-kit/issues/167); Jan 2025, now completed) —
but those add functions to a TypeScript *library*, not a progressive agent **skill**. Every
post-token protocol, grants program, and DAO treasury hits this, and today they do it by
hand against an SDK whose canonical package even *moved* (the widely-referenced
`@solana/spl-governance` is abandoned; the live one is `@realms-today/spl-governance`).

This skill encodes the safe path: **resolve program version → build → simulate-gate →
sign**, plus a decode-and-red-flag discipline for reviewing proposals, and an honest
runtime-verification list so the agent never hardcodes a stale program ID or PDA seed.

## What's inside

```
solana-governance-skill/
├── skill/
│   ├── SKILL.md                       # routing hub (progressive, token-efficient)
│   ├── architecture.md                # program IDs, versions, account model, lifecycle
│   ├── proposal-authoring.md          # build a proposal + the mandatory simulate gate
│   ├── proposal-analysis.md           # decode, reconcile, red-flag a proposal
│   ├── treasury-ops.md                # native treasury, transfers, DAO-vs-Squads
│   ├── voter-weight-plugins.md        # voting params + VSR / plugin model
│   ├── testing-devnet.md              # end-to-end devnet & local-validator testing
│   └── references/
│       ├── sdk-reference.md           # exact SDK signatures + the simulate-gate code
│       ├── instruction-discriminators.md  # decode tables for SPL Token/System/BPF/Anchor
│       └── pitfalls.md                # 20 failure modes + 15 runtime-verify items
├── agents/
│   ├── governance-architect.md        # opus — DAO design, voting params, authority migration
│   └── proposal-analyst.md            # sonnet — decode + risk-assess proposals & voting power
├── commands/
│   ├── create-proposal.md             # /create-proposal
│   ├── explain-proposal.md            # /explain-proposal
│   └── treasury-transfer.md           # /treasury-transfer
├── rules/
│   └── governance-safety.md           # auto-loading non-negotiable safety constraints
├── install.sh · install.ps1           # bash + PowerShell installers
├── CLAUDE.md · README.md · LICENSE (MIT)
└── skill-registry-entry.json          # drop-in entry for the kit's skill-registry.json
```

## How it loads (token-efficient)

`SKILL.md` is the only file read on invocation. It carries a routing table that maps a
request to **one** topic file — e.g. "explain this proposal" opens `proposal-analysis.md`
+ `references/instruction-discriminators.md`, nothing else. The full corpus is available
on demand without paying for it up front.

## Default stack (verified 2026-06)

| Layer | Choice |
|---|---|
| TS SDK | `@realms-today/spl-governance@^0.3.33` (active fork; `@solana/spl-governance@0.3.28` is abandoned) |
| Web3 | `@solana/web3.js@^1.95` — **not** v2.x |
| Plugin | `@blockworks-foundation/voter-stake-registry-client` (VSR, production-stable) |
| Program (ref) | `spl-governance = "4.0.0"` (minimal maintenance; source at Mythic-Project) |
| Shared program ID | `GovER5Lthms3bLBqWub97yVrMmEogzX7xNjdXpPPCVZw` (verify on-chain) |

Versions and program IDs drift, so the skill labels facts **[VERIFIED] / [VERIFY] /
[OPEN]** and refuses to assert anything unconfirmed — see `skill/references/pitfalls.md`.

## Install

Clone, then run the installer for your platform.

```bash
# macOS / Linux
./install.sh                 # personal scope → ~/.claude
./install.sh --project       # project scope  → ./.claude
./install.sh --path /some/dir
```

```powershell
# Windows (PowerShell)
./install.ps1                # personal scope → ~/.claude
./install.ps1 -Project       # project scope  → ./.claude
./install.ps1 -Path C:\work\my-dao
```

The installer copies `skill/` → `<.claude>/skills/solana-governance/` and merges
`agents/`, `commands/`, `rules/` into the corresponding `.claude` folders. (A standalone
install lives at `skills/solana-governance/`; the Solana AI Kit submodule path below is
`skills/ext/solana-governance/` — point your `SKILL.md` routing entry at whichever you use.)

### Use inside the Solana AI Kit

Add as a submodule and register one routing row:

```bash
git submodule add https://github.com/TomazMPP/solana-governance-skill \
  .claude/skills/ext/solana-governance
```

Then merge `skill-registry-entry.json` into the kit's
`.claude/skills/skill-registry.json` and add a routing line in the hub `SKILL.md`
(e.g. *"DAO governance / proposals / treasury → `ext/solana-governance/SKILL.md`"*).

## Try it

- *"Draft a proposal to transfer 500 USDC from our DAO treasury to `<addr>`."*
- *"Explain what proposal `<address>` actually does and flag any risks."*
- *"Why is our proposal stuck in Executing?"*
- *"Should we use a DAO or a Squads multisig for our treasury?"*
- *"Set up a devnet realm so I can test our governance end-to-end."*

## Safety posture

This skill **never** signs a proposal whose simulation fails, **never** trusts a
proposal's description over its decoded bytes, **always** uses the native treasury PDA
(not the plain governance account) as the authority for funds, mints, and upgrade
authority, and **never** hardcodes a `[VERIFY]/[OPEN]` fact. It is engineering-only and defers securities/regulatory questions to a legal skill.

## Scope & non-goals

In scope: SPL Governance / Realms proposal authoring, analysis, treasury ops, voting
config, voter-weight plugins, and testing. Out of scope (delegated): multisig
implementation (`squads`), Anchor/program fundamentals (`solana-dev`), and legal advice
(`crypto-legal`).

## License

MIT — see [LICENSE](LICENSE).
