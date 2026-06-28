# CLAUDE.md — solana-governance-skill

Project-scope configuration for working on Solana DAO governance (SPL Governance /
Realms). On any governance task, read `skill/SKILL.md` first and route from there.

## Default stack (verified 2026-06)
- TS SDK: `@realms-today/spl-governance@^0.3.33` — the active fork. **Never** the
  abandoned `@solana/spl-governance@0.3.28`.
- `@solana/web3.js@^1.95` (not v2.x); pin `borsh@^0.3.1`, `superstruct@^0.15.2`.
- VSR: `@blockworks-foundation/voter-stake-registry-client`.
- Shared program ID `GovER5Lthms3bLBqWub97yVrMmEogzX7xNjdXpPPCVZw` — verify on-chain.

## Non-negotiable rules (see `rules/governance-safety.md`)
1. Resolve `getGovernanceProgramVersion` before building/decoding anything.
2. Gate every proposal/treasury submission on `simulateTransaction`; abort on `err`.
3. Native treasury PDA — not the governance account — is the authority for funds, mints,
   and upgrade authority.
4. Decode every `InstructionData`; they execute atomically.
5. Check each `ProposalTransaction.execution_status` after execution (ghost-proposal trap).
6. `description_link` is untrusted — trust decoded bytes.
7. Never hardcode a `[VERIFY]/[OPEN]` fact (program ID, PDA seed, SDK field, plugin ID).

## Communication style
- Code-first, concise. State what executes, on whose authority, and the hold-up delay.
- Always surface `[VERIFY]/[OPEN]` items the user must confirm on-chain.
- Two-strike rule: if an assumption fails verification twice, stop and ask.

## Routing
| Task | File / Command / Agent |
|---|---|
| Author a proposal | `skill/proposal-authoring.md` · `/create-proposal` |
| Explain/review a proposal | `skill/proposal-analysis.md` · `/explain-proposal` · `proposal-analyst` |
| Treasury transfer | `skill/treasury-ops.md` · `/treasury-transfer` |
| DAO design / voting params | `skill/architecture.md` · `skill/voter-weight-plugins.md` · `governance-architect` |
| Test before mainnet | `skill/testing-devnet.md` |

## Delegates to
`solana-dev` (program/Anchor basics), `squads` (multisig), `crypto-legal` (legal). This
skill is engineering-only and gives no legal advice.
