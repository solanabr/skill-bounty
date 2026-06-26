# Solana Fiat Rails Skill

A Claude Code skill for Solana builders integrating stablecoin (USDC/USDG) off-ramps and on-ramps with local payment rails in Nigeria and Brazil.

## The Problem

Most Solana payment tooling assumes US/EU off-ramps. Builders in Nigeria and Brazil — and the developers building products for those markets — have to wire up local payment processors by hand, with no AI-agent-ready reference covering:

- How Monnify, Paystack, Flutterwave, OPay, and PalmPay disbursement APIs actually work
- Brazilian PIX integration (mTLS auth, dynamic QR codes, webhook delivery)
- Webhook reconciliation patterns that are safe under retries and network failures
- The compliance flags that matter (KYC tiers, CBN reporting thresholds, Receita Federal)
- How to sequence on-chain settlement against off-chain payout confirmation without drift

This skill fills that gap.

## Who It's For

- Solana developers building payout infrastructure for Nigeria or Brazil
- Product builders adding stablecoin off-ramp to an existing product
- Teams building on-ramp flows (local currency → USDC)
- Anyone debugging stuck payouts, missed webhooks, or reconciliation drift in a live integration

## What's Included

```
skill/
├── SKILL.md                         ← routing hub — start here
├── nigeria-rails.md                 ← Monnify, Paystack, Flutterwave, OPay, PalmPay
├── brazil-pix.md                    ← PIX: auth, QR codes, key transfers, webhooks
├── reconciliation-patterns.md       ← webhook idempotency, state machine, drift detection
├── kyc-compliance-notes.md          ← KYC tiers, reporting thresholds, compliance flags
├── onramp-vs-offramp-architecture.md ← system design, float management, sequencing
└── resources.md                     ← provider docs, SDKs, regulatory links

agents/
├── fiat-rails-architect.md          ← system design agent (opus)
└── reconciliation-engineer.md       ← debugging agent (sonnet)

commands/
└── reconcile-check.md               ← /reconcile-check slash command
```

## Installation

### Standard (recommended)

```bash
git clone https://github.com/solanabr/solana-fiat-rails-skill.git
cd solana-fiat-rails-skill
./install.sh
```

Installs to `~/.claude/skills/solana-fiat-rails/`.

### Custom location

```bash
./install-custom.sh
```

Interactive installer — choose personal or project-level install.

### As a git submodule (for the kit)

```bash
git submodule add https://github.com/solanabr/solana-fiat-rails-skill \
  .claude/skills/ext/solana-fiat-rails
```

## Quick Usage

Once installed, ask Claude Code:

- "Help me set up Monnify disbursements for vendor payouts in NGN"
- "Write a PIX dynamic QR code integration with Gerencianet"
- "My Monnify webhook isn't being verified — what's wrong?"
- "Design a USDC → NGN off-ramp with float management"
- "What KYC limits apply for NGN transfers above ₦4M?"
- "/reconcile-check — audit my payout batch from yesterday"

## Skill Design

**Progressive loading:** Claude loads only the file relevant to your question. Asking about PIX doesn't load the Nigeria file. This keeps context usage low and responses focused.

**Production-grade patterns:** Every code snippet reflects real integration patterns — including error handling, idempotency, webhook verification, and reconciliation. Not toy demos.

**Compliance-aware:** Compliance guidance is woven throughout but always flagged as operational notes, not legal advice. The skill recommends local counsel for compliance decisions.

## Contributing

This skill was built for Solana builders with experience in Nigerian and Brazilian markets. If you have real integration experience with any of the covered providers and want to improve accuracy — PRs welcome.

## License

MIT — see [LICENSE](LICENSE).

---

Maintained by **Superteam Brazil**. Part of the [Solana AI Kit](https://github.com/solanabr/solana-ai-kit).
