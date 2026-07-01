---
name: solana-oracle-guard
description: Oracle price safety for Solana programs — the trust-gate layer that runs after Pyth/Switchboard SDK calls and before acting on the value. Covers staleness, confidence bounding, cross-feed reconciliation, account substitution defense, and manipulation-resistance patterns for lending, liquidation, and perps protocols on Anchor 0.31+.
user-invocable: true
---

# solana-oracle-guard-skill

Oracle price safety for Solana programs. Covers the **trust layer on top of Pyth and Switchboard SDK usage** — the checks that run after you fetch a price and before you act on it.

> **Scope:** This skill is not a substitute for `pyth-skill` or `switchboard-skill`, which teach correct SDK integration. This skill governs what happens after the call: whether the returned value is fresh, bounded, unmanipulated, and from the account you actually expect.

---

## When to load this skill

Load a sub-file when the task matches. Do not load all sub-files at once.

| Task | Load |
|---|---|
| Checking if a price is stale before using it | `staleness.md` |
| Bounding price by confidence interval (collateral / debt) | `confidence.md` |
| Defending against oracle manipulation (liquidation paths, large positions) | `manipulation.md` |
| Reconciling Pyth vs Switchboard, or detecting feed disagreement | `cross-feed.md` |
| Verifying the oracle account is not spoofed or substituted | `account-safety.md` |
| Reviewing a real incident for context on what goes wrong | `incidents.md` |

---

## Core principle

Every oracle read on Solana must pass **five gates** before the value is trusted:

```
Raw price feed
      │
      ▼
[1] ACCOUNT GATE     — is this the oracle account we expect?
      │
      ▼
[2] FRESHNESS GATE   — is the price recent enough for this operation?
      │
      ▼
[3] STATUS GATE      — is the feed in a trading/valid state?
      │
      ▼
[4] CONFIDENCE GATE  — is the spread within acceptable bounds?
      │
      ▼
[5] SANITY GATE      — does the price fall within known bounds for this asset?
      │
      ▼
 Trusted value → act on it
```

Failing any gate must **halt the instruction**, not silently use the value. The safest oracle failure mode is a rejected transaction, not a silent price assumption.

---

## Quick reference: common thresholds

These are starting points. Each protocol should tune to its own risk profile.

| Check | Conservative | Standard | Aggressive |
|---|---|---|---|
| Staleness (standard ops) | 30s | 60s | 120s |
| Staleness (liquidations) | 5s | 10s | 30s |
| Confidence ratio (`conf/price`) | 0.5% | 1% | 2% |
| Cross-feed divergence | 0.5% | 1% | 3% |
| Price velocity (per slot) | 5% | 10% | 20% |
| Min oracle responses (Switchboard) | 7 | 5 | 3 |

---

## SDK versions covered

- `@pythnetwork/pyth-solana-receiver-sdk` v2.0.0
- `switchboard-on-demand` v0.13.0
- Anchor 0.31.x (Rust on-chain checks)
- `@solana/kit` (TypeScript client-side validation)

---

## What this skill does NOT cover

- How to call the Pyth or Switchboard SDK (see `pyth-skill`, `switchboard-skill`)
- General program security (see `solana-dev-skill` security reference)
- Flash loan attack vectors beyond oracle context
- MEV / sandwich attack prevention
