# Solana Payment Ops Skill

A Claude Code skill addon for launching and operating production Solana payment systems: invoices, stablecoin checkout, payment confirmation, reconciliation, refunds, monitoring, incident response, and launch readiness.

> Extends: [solana-dev-skill](https://github.com/solana-foundation/solana-dev-skill)

## Overview

Most payment failures in Solana apps are not caused by missing transfer code. They happen in the operational layer around quotes, idempotency, confirmation, partial payments, reconciliation, refunds, webhooks, and incident handling.

This skill gives agents a structured workflow for building and reviewing those payment operations before money moves in production.

## What's Included

| Skill file | Purpose |
| --- | --- |
| [skill/SKILL.md](skill/SKILL.md) | Entry point, routing, and operating procedure |
| [skill/architecture.md](skill/architecture.md) | Payment system architecture and state machine |
| [skill/stablecoin-payments.md](skill/stablecoin-payments.md) | Solana Pay, SPL token, USDC, and reference-based checkout patterns |
| [skill/reconciliation.md](skill/reconciliation.md) | Ledger schema, matching rules, idempotency, and SQL examples |
| [skill/refunds-disputes.md](skill/refunds-disputes.md) | Refund, underpayment, overpayment, and dispute workflows |
| [skill/monitoring-runbooks.md](skill/monitoring-runbooks.md) | Alerts, dashboards, and payment incident runbooks |
| [skill/security-compliance.md](skill/security-compliance.md) | Key custody, token account, PII, and compliance handoff guardrails |
| [skill/testing.md](skill/testing.md) | Unit, integration, devnet, mainnet-read-only, and launch checks |
| [skill/resources.md](skill/resources.md) | Curated Solana payment and tooling references |

## Why This Helps Solana AI Kit Users

This addon focuses on the operational concerns that product teams hit after the first demo works:

- Stablecoin invoice and checkout design
- Durable payment state machines
- On-chain reference matching
- Duplicate webhook and retry handling
- Partial, late, overpaid, and wrong-token payments
- Refund controls and dispute records
- Mainnet-safe read-only monitoring
- Launch readiness checklists for money-moving Solana apps

## Installation

### Recommended: Custom Install

```bash
git clone https://github.com/JahnuNyamu/solana-payment-ops-skill
cd solana-payment-ops-skill
./install-custom.sh
```

The custom installer lets you choose a personal or project-local Claude skill directory.

### Standard Install

```bash
./install.sh
./install.sh -y
```

Defaults:

- Installs to `~/.claude/skills/solana-payment-ops`
- Copies `CLAUDE.md` to `~/.claude/CLAUDE.md` after backing up an existing file
- Does not install `solana-dev-skill` automatically; install it separately if missing

## Validation

Run the local repository checks before publishing or submitting:

```bash
npm test
```

The validator checks required files, frontmatter, internal links, and install script presence.

## Example Prompts

```text
Design a Solana USDC checkout flow for subscriptions with invoices and reconciliation.
```

```text
Review this payment webhook implementation for duplicate confirmations and partial payments.
```

```text
Create a launch checklist for a Solana Pay merchant app going live next week.
```

```text
Write a refund and dispute workflow for a stablecoin marketplace.
```

## Repository Structure

```text
solana-payment-ops-skill/
  CLAUDE.md
  README.md
  LICENSE
  package.json
  install.sh
  install-custom.sh
  scripts/
    validate-skill.mjs
  skill/
    SKILL.md
    architecture.md
    stablecoin-payments.md
    reconciliation.md
    refunds-disputes.md
    monitoring-runbooks.md
    security-compliance.md
    testing.md
    resources.md
  agents/
    payment-ops-architect.md
    reconciliation-analyst.md
    incident-commander.md
  commands/
    design-payment-flow.md
    reconcile-payments.md
    launch-check.md
```

## Bounty Fit

This submission is a public GitHub repository containing a new Solana skill, an entry point, structured documentation, focused agents, reusable commands, install scripts, and a validation command. It is designed to be useful to Solana AI Kit users building payment products, marketplaces, stablecoin checkout, creator payouts, or merchant workflows.

