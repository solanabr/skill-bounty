# PR to solanabr/skill-bounty

**Title:** `feat: add solana-fiat-rails-skill — USDC/USDG to NGN & BRL off-ramps`

**Body:**

```
Bridge USDC/USDG stablecoins to local fiat payment rails in Nigeria and Brazil.

No existing Solana skill covers this. Builders wire up Monnify, Paystack, PIX,
and reconciliation from scratch every time.

Includes:
- nigeria-rails.md — Monnify, Paystack, Flutterwave, OPay (webhooks, bank codes, failure modes)
- brazil-pix.md — PIX: mTLS auth, dynamic QR, webhook delivery
- reconciliation-patterns.md — state machine, idempotency, drift detection
- kyc-compliance-notes.md — CBN tiers, Receita Federal, compliance checks
- onramp-vs-offramp-architecture.md — float management, FX risk, sequencing
- SKILL.md — progressive routing hub
- 2 agents, /reconcile-check command, install scripts, MIT license

MIT — Superteam Brazil
```
