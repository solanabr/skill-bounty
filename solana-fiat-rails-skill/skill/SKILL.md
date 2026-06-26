---
name: solana-fiat-rails
description: Stablecoin (USDC/USDG) off-ramp and on-ramp to local fiat payment rails in Nigeria and Brazil. Routes to Monnify, Paystack, Flutterwave, OPay, PalmPay (Nigeria) and PIX (Brazil) integration patterns, webhook reconciliation, idempotency, on-chain/off-chain settlement matching, and KYC compliance flags. For Solana program development, delegates to solana-dev-skill.
user-invocable: true
---

# Solana Fiat Rails Skill

Bridge between Solana stablecoins (USDC, USDG) and local payment infrastructure in emerging markets. Covers the full payout/collection cycle: on-chain settlement → provider API → local bank or mobile money → webhook confirmation → reconciliation.

## What This Skill Is For

### Nigeria — Fiat Payouts & Collections

- Disbursing USDC proceeds to Nigerian bank accounts via Monnify, Paystack, or Flutterwave
- Virtual account collection (receive NGN, bridge to on-chain)
- Bulk payout automation (vendor payments, rider earnings, agent payouts)
- Webhook verification and retry-safe reconciliation
- OPay and PalmPay wallet-to-wallet transfers for last-mile delivery

### Brazil — PIX Integration

- Receiving BRL via PIX into a float account, then bridging to on-chain USDC
- Sending USDC proceeds out via PIX (key-based or QR code)
- Dynamic QR code generation for checkout flows
- Webhook reconciliation for instant PIX credits
- PSP selection (Gerencianet/Efí, Pagar.me, Asaas, Inter)

### Cross-Cutting

- On-chain confirmation → off-chain payout sequencing
- Idempotency and deduplication across retries
- Reconciliation drift detection and correction
- KYC/AML flag awareness per country
- Float account management under stablecoin/fiat volatility

---

## Operating Procedure

### 1. Classify the Request

| User asks about...                        | Read this file                          |
|-------------------------------------------|-----------------------------------------|
| Monnify setup, virtual accounts, payouts  | [nigeria-rails.md](nigeria-rails.md)    |
| Paystack transfers or collections         | [nigeria-rails.md](nigeria-rails.md)    |
| Flutterwave NGN transfers                 | [nigeria-rails.md](nigeria-rails.md)    |
| OPay or PalmPay wallet payouts            | [nigeria-rails.md](nigeria-rails.md)    |
| PIX QR codes or key-based transfers       | [brazil-pix.md](brazil-pix.md)          |
| PIX webhook handling                      | [brazil-pix.md](brazil-pix.md)          |
| Brazilian PSP selection                   | [brazil-pix.md](brazil-pix.md)          |
| Webhook idempotency or deduplication      | [reconciliation-patterns.md](reconciliation-patterns.md) |
| On-chain tx matching to off-chain payout  | [reconciliation-patterns.md](reconciliation-patterns.md) |
| Reconciliation drift or missed webhooks   | [reconciliation-patterns.md](reconciliation-patterns.md) |
| KYC limits, AML rules, what to flag       | [kyc-compliance-notes.md](kyc-compliance-notes.md) |
| Architecture: USDC in → NGN/BRL out       | [onramp-vs-offramp-architecture.md](onramp-vs-offramp-architecture.md) |
| Float accounts, FX exposure               | [onramp-vs-offramp-architecture.md](onramp-vs-offramp-architecture.md) |
| Provider docs, SDK links                  | [resources.md](resources.md)            |

### 2. Pick the Right Agent

| Task type                   | Agent                       | Model  |
|-----------------------------|-----------------------------|--------|
| Architecture design         | fiat-rails-architect        | opus   |
| Integration code            | (inline, use sonnet)        | sonnet |
| Reconciliation debugging    | reconciliation-engineer     | sonnet |
| Compliance flag review      | (inline, use sonnet)        | sonnet |

### 3. Default Stack Decisions (Opinionated)

**Nigeria:**
- Primary: Monnify for NGN disbursements (best bulk payout API, Moniepoint-backed reliability)
- Collection fallback: Paystack virtual accounts (better API DX)
- Last-mile mobile money: OPay where bank penetration is low
- Webhook delivery: always require HMAC-SHA512 verification before processing

**Brazil:**
- Primary PSP: Gerencianet/Efí Bank (best PIX API documentation, sandbox is free)
- QR code type: Dynamic QR for checkout (static QR only for fixed-amount subscriptions)
- Webhook auth: validate `x-gerencianet-hook-token` or PSP-equivalent header

**On-chain side:**
- Confirm ≥ 1 slot for transfers under $500 USDC equivalent
- Confirm ≥ 32 slots (finalized) before releasing any fiat payout
- Use Helius or QuickNode webhooks for on-chain confirmation events

---

## Progressive Disclosure

Read only the file(s) relevant to the current task. Do not load all files.

| File | When to load |
|------|-------------|
| [nigeria-rails.md](nigeria-rails.md) | Any Nigeria/NGN payout or collection question |
| [brazil-pix.md](brazil-pix.md) | Any Brazil/BRL/PIX question |
| [reconciliation-patterns.md](reconciliation-patterns.md) | Webhook handling, idempotency, drift, audit |
| [kyc-compliance-notes.md](kyc-compliance-notes.md) | Compliance flags, KYC tiers, what to surface to users |
| [onramp-vs-offramp-architecture.md](onramp-vs-offramp-architecture.md) | System design, float management, sequencing |
| [resources.md](resources.md) | Finding provider documentation or SDKs |

---

## Commands

| Command | Description |
|---------|-------------|
| /reconcile-check | Audit a payout batch for unmatched on-chain txs and missing webhooks |

---

## Key Invariants

These apply across all markets — load the relevant sub-file for implementation details:

1. **Never release fiat before on-chain finality.** Solana txs can be dropped; wait for finalized commitment.
2. **Every payout must have an idempotency key.** Providers retry webhooks; your handler must be safe to call N times.
3. **Log every state transition.** On-chain confirmed → payout initiated → provider accepted → webhook received → reconciled. Missing any step = undetectable drift.
4. **Float accounts carry FX risk.** Holding NGN or BRL against USDC creates exposure. Document and bound the window.
5. **KYC limits are per-transaction AND cumulative.** A single ₦5M transfer may pass but trigger CBN reporting; daily volume across multiple payees may not.
