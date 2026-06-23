---
name: solana-x402-seller-security
description: >-
  Harden an x402 SELLER (Solana + EVM multi-rail) against the attack surface
  formalized in 2026. Maps the five academic Security Invariants and the
  documented attacks to concrete, Solana-aware defenses, with a zero-dependency
  heuristic checker. Use when building, reviewing, or auditing any service that
  charges AI agents over x402 / HTTP 402 — especially on Solana (USDC SPL).
license: MIT
---

# Solana x402 Seller Security Skill

Most x402 guides teach you how to **accept** a payment. This skill teaches you how
to accept one **without getting drained** — the seller side that the happy-path
tutorials skip. It is grounded in a live, multi-rail (Base + Solana) production
seller you can audit right now, and mapped 1:1 to the 2026 academic security
literature on x402.

> **This is the seller-defense layer, not a trading skill.** No market signals,
> no alpha — just the payment hardening every x402 seller needs.

## Proof it's battle-tested (verify in ~30 seconds)

A live reference seller advertises **two rails with an identical dollar amount**
and returns a real `402` you can inspect yourself — no trust required:

```bash
curl -i https://hypernatt.com/api/m2m/similarity-match   # real 402, accepts[] = Base + Solana
curl    https://hypernatt.com/.well-known/x402            # networks: eip155:8453 + solana:5eykt4...
# on-chain proof the seller is a real business (live Hyperliquid vault):
# https://app.hyperliquid.xyz/vaults/0x04e2eb302fe9ff23a9d1f2455084af624737a6d8
```

### x402 weakness (2026) → defense → status in the reference seller

| x402 weakness (formalized 2026) | Seller defense | Status (reference seller) |
|---|---|---|
| **I1 Payment Integrity** — deliver only if it settles [P1 §5.3] | verify **then** settle (CDP `settle` waits for confirmation), never deliver on a failed settle | **LIVE** — every paid call settles |
| **Revert-grant / TOCTOU** [P2 I-A, Thm.7] | settle is blocking (~1s on Base/Solana); micro-price makes reorg risk negligible | **LIVE** — settle-before-deliver |
| **I2 Value Consistency** — cross-rail parity [P1 §3.2] | derive every rail's atomic amount from one base (Base→Solana) | **LIVE** — identical `1000` both rails |
| **I3 Context Binding** — "pay A, get B" [P1 §4.2 / P2 II] | rebuild requirement server-side (never trust buyer-echoed `payTo`); resource bound in challenge | **PARTIAL** — flat price + read-only routes neutralize impact; cryptographic `resource_id` binding still recommended (no SDK enforces it) |
| **I4 Authorization Uniqueness** — replay/DGR=n [P1 §4.3 / P2 II] | on-chain nonce = one settlement | **PARTIAL** — HTTP pre-grant idempotency claim recommended (nonce alone does not stop duplicate grants) |
| **I-B Settlement preemption** [P2 §3.1.2] | settlement routed through the hosted CDP facilitator; no public caller-unbound `settle()` exposed | **LIVE** |
| **Solana base58 corruption** (not in EVM-centric papers) | never `.toLowerCase()` a Solana `payTo`/`asset`/`mint`; gate EVM normalization behind an SVM check | **LIVE** — case preserved (verifiable in the 402) |
| **Attack III cache leakage** [P2 §3.3] | mark paid responses `no-store, private` | **CHECKER** — flagged by this skill |

Honest by design: `PARTIAL`/`CHECKER` are shown, not hidden. A real production
seller does not satisfy all five invariants for free — which is exactly why the
checker exists. (`[P1]` = arXiv:2605.30998, `[P2]` = arXiv:2605.11781.)

## Run the checker (zero dependencies)

```bash
node skill/checker/x402-seller-lint.mjs path/to/your/seller/        # scan a file or dir
node skill/checker/x402-seller-lint.mjs --json src/ > report.json   # machine-readable
cat handler.ts | node skill/checker/x402-seller-lint.mjs -          # stdin
node --test skill/checker/x402-seller-lint.test.mjs                 # the skill's own tests
```

Exit code `0` = GO, `1` = NO-GO (a CRITICAL or HIGH finding). It is a **heuristic
linter, not a proof**: a clean report is necessary, not sufficient.

## Routing (load only what you need)

| You want to… | Read |
|---|---|
| Understand the 5 Security Invariants (the framework) | [`01-invariants.md`](01-invariants.md) |
| Map each attack to a concrete defense | [`02-attacks-defenses.md`](02-attacks-defenses.md) |
| Get Solana right (base58, SPL mint, feePayer, multi-rail) | [`03-solana-money-safety.md`](03-solana-money-safety.md) |
| Order verify / settle / deliver correctly | [`04-verify-settle-flow.md`](04-verify-settle-flow.md) |
| Ship: copy-paste pre-prod GO/NO-GO checklist | [`05-checklist.md`](05-checklist.md) |
| Run the automated scan | `skill/checker/` (rules + linter + tests) |

## Sources

- P1 — Ling et al., *Free-Riding in the AI Economy: Demystifying Logic Flaws in
  x402-Enabled Payment Systems*, arXiv:2605.30998 (5 Security Invariants).
- P2 — Li, Wang, Wang, *Five Attacks on x402 Agentic Payment Protocol*,
  arXiv:2605.11781 (attacks + mitigations M1–M6).
- x402 spec: https://www.x402.org/ · Solana x402: https://solana.com/x402

Content was rephrased from these sources for licensing compliance; figures and
section numbers are cited so you can verify against the originals.
