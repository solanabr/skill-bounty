# Solana Payments Ops Skill

A Solana AI Kit skill for operating stablecoin and payment products after the first prototype works.

This skill helps founders and engineers design, launch, reconcile, troubleshoot, and support Solana payment flows with explicit safety gates. It focuses on practical day-2 operations: Solana Pay choices, USDC and Token-2022 transfer handling, webhook and indexer design, reconciliation, refunds, wallet-risk evidence gathering, incident response, and treasury handoff.

## Why This Exists

Solana payment products rarely fail because the happy-path transfer example is missing. They fail because production teams need a repeatable way to answer operational questions:

- Which payment path fits this product: payment links, QR codes, Commerce Kit, direct token transfer, or transaction request?
- Are we validating the mint address, token program, reference key, amount units, memo, and commitment level correctly?
- Can support prove whether an order was paid once, twice, refunded, failed, or still pending?
- Are webhook duplicates, retry loss, RPC lag, and indexer drift handled idempotently?
- What public evidence should we collect before trusting a counterparty wallet?
- Who signs, who monitors, who escalates, and who can pause the flow during an incident?

## What This Skill Does

| User asks | The skill routes to |
|---|---|
| "Review our USDC checkout architecture before launch." | `payment-architecture.md`, `solana-pay.md`, `treasury-ops.md` |
| "Our webhook credited an order twice." | `stablecoin-reconciliation.md`, `incident-response.md` |
| "Can support prove this customer paid?" | `stablecoin-reconciliation.md` |
| "Screen this wallet before paying it." | `wallet-risk-triage.md` |
| "What should our treasury handoff look like?" | `treasury-ops.md` |
| "Which references should the agent verify before answering?" | `references.md` |

## What This Skill Does Not Do

- It is not legal advice and does not replace counsel, compliance staff, or sanctions counsel.
- It does not bypass KYC, AML, sanctions, issuer, exchange, or platform controls.
- It does not ask for private keys, seed phrases, wallet export files, or custodial secrets.
- It does not sign or broadcast mainnet transactions without an explicit human-review gate.
- It is not a smart-contract audit skill. Route program vulnerabilities to `solana-auditor-skill`, Trail of Bits, or Solana security skills.
- It is not a CLMM position manager or liquidity strategy assistant.

## Fit With Existing Skills

| Adjacent skill or docs | Overlap | Difference |
|---|---|---|
| `crypto-legal-skill` | Sanctions and compliance appear as escalation triggers. | This skill is operational only. It gathers evidence, labels confidence, and tells the user when to involve counsel. |
| `solana-auditor-skill` | Both care about safe systems. | This skill reviews payment operations, support runbooks, reconciliation, webhooks, and treasury handoff rather than program vulnerabilities. |
| `position-manager-skill` | Both touch Solana DeFi operations. | This skill does not manage CLMM/DLMM positions, ranges, IL, or rebalancing. |
| Helius/Core AI | Webhooks and data APIs are important inputs. | This skill chooses operating patterns, idempotency, fallback reads, and support evidence, not just API calls. |
| General Solana dev skills | Uses Solana Pay, token accounts, Token-2022, and RPC concepts. | This skill packages the production payment workflow around those primitives. |

## Installation

From this repository root:

```bash
./install.sh
```

Defaults:

- Claude Code skill install path: `~/.claude/skills/solana-payments-ops`
- Codex skill mirror path, when `~/.codex/skills` exists: `~/.codex/skills/solana-payments-ops`

Override install locations:

```bash
CLAUDE_SKILLS_HOME="$PWD/.claude/skills" CODEX_SKILLS_HOME="$PWD/.codex/skills" ./install.sh
```

The installer copies markdown skill files only. It makes no network calls and does not overwrite an existing install without first moving it to a timestamped backup.

## Use

After installation, ask your agent for tasks like:

```text
Use solana-payments-ops to review our USDC checkout launch plan.
Use solana-payments-ops to build a reconciliation checklist for yesterday's failed orders.
Use solana-payments-ops to screen this public Solana wallet using only public evidence.
Use solana-payments-ops to draft a payment incident response runbook.
```

Commands included:

- `/payment-readiness` - launch readiness review for stablecoin checkout.
- `/reconcile-payments` - order/payment ledger reconciliation workflow.
- `/wallet-risk-review` - public-source wallet evidence review.

Agents included:

- `payments-ops-architect` - payment architecture, reconciliation, treasury handoff, and incident runbooks.
- `payment-risk-analyst` - wallet-risk triage with public evidence and confidence labels.

## Repository Layout

```text
solana-payments-ops-skill/
|-- CLAUDE.md
|-- LICENSE
|-- README.md
|-- install.sh
|-- agents/
|-- commands/
|-- examples/
|-- rules/
|-- skill/
`-- tests/
```

## Validate

```bash
bash tests/validate-structure.sh
```

The validator checks required files, non-empty `skill/SKILL.md`, MIT license text, executable-file policy, and placeholder URLs.

## Maintenance

Last source review: `2026-06-24`.

Payment, RPC, stablecoin, and sanctions-screening guidance changes quickly. Update `skill/references.md` whenever source URLs or operational assumptions change.
