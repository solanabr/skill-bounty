# UX Audit — Transaction Flow Analysis

You are performing a **Solana dApp UX audit**. Your goal is to analyze the
user's transaction flow (on-chain program calls, wallet interactions, and
frontend signing logic) and produce a structured optimization report.

---

## Step 1 — Gather Context

Ask the user for the following. Accept whatever subset they provide:

| Input                        | Required | Notes                                             |
|------------------------------|----------|---------------------------------------------------|
| Program ID(s)                | Yes      | The on-chain program addresses the dApp calls.    |
| Frontend framework           | No       | React / Next.js / Vue / Svelte. Default: React.   |
| Wallet adapter version       | No       | `@solana/wallet-adapter-*` version.               |
| RPC endpoint                 | No       | Mainnet / Devnet / custom. Default: Mainnet-beta. |
| Sample transaction signature | No       | A recent tx sig for on-chain inspection.          |
| Known pain points            | No       | Any UX complaints from real users.                |

If the user provides a **transaction signature**, use `@solana/web3.js` v2
(`getTransaction` with `maxSupportedTransactionVersion`) to fetch and parse it.

---

## Step 2 — Analyze Transaction Flow

Run through this checklist against the user's codebase and/or on-chain data:

### 2.1 Wallet Connection

- [ ] Is the wallet adapter wrapped at the app root (`WalletProvider`)?
- [ ] Are multiple wallet adapters registered (Phantom, Solflare, Backpack, etc.)?
- [ ] Is auto-connect enabled with a persisted adapter name?
- [ ] Does the UI degrade gracefully when no wallet is installed?
- [ ] Is `WalletMultiButton` or a custom equivalent used?
- [ ] Are connection errors surfaced to the user (not swallowed)?

### 2.2 Transaction Construction

- [ ] Are transactions using Versioned Transactions (`VersionedTransaction`)?
- [ ] Is `ComputeBudgetProgram.setComputeUnitLimit` called with a right-sized value?
- [ ] Is `ComputeBudgetProgram.setComputeUnitPrice` used for priority fees?
- [ ] Are priority fee estimates fetched dynamically (`getRecentPrioritizationFees`)?
- [ ] Is `getLatestBlockhash` called with `confirmed` commitment?
- [ ] Are lookup tables (ALTs) used when instruction count > 4?

### 2.3 Transaction Signing & Sending

- [ ] Is `sendTransaction` used instead of `signTransaction` + `sendRawTransaction` (unless batching)?
- [ ] Is `skipPreflight: false` the default (preflight catches errors early)?
- [ ] Is transaction confirmation awaited with `confirmTransaction` using `blockhash` strategy?
- [ ] Is there a retry mechanism with exponential backoff on `BlockhashNotFound`?
- [ ] Are simulation errors decoded and shown to the user in plain language?

### 2.4 Error Handling & Feedback

- [ ] Are Anchor/program-specific error codes decoded to human-readable messages?
- [ ] Is there a loading state shown during signing, sending, and confirmation?
- [ ] Is the user notified of success with a Solana Explorer / SolanaFM link?
- [ ] Are timeout errors (> 60s confirmation) handled with a "retry" affordance?
- [ ] Is there a React Error Boundary wrapping transaction-related components?

### 2.5 Mobile & Responsive

- [ ] Does the wallet adapter detect mobile wallets (e.g., Phantom mobile deep-links)?
- [ ] Is the signing modal usable on viewports < 400px?
- [ ] Are touch targets ≥ 44×44px?

---

## Step 3 — Generate the UX Audit Report

Output a structured markdown report using this exact template:

```markdown
# 🔍 Solana dApp UX Audit Report

**dApp:** {name or Program ID}
**Date:** {ISO 8601}
**Framework:** {React | Vue | …}
**Network:** {Mainnet | Devnet}

---

## Executive Summary

{2–3 sentence summary of overall UX health. Mention the critical-severity count.}

## Findings

### 🔴 Critical

{Each finding as a bullet: **Issue** — description — **Fix** — concrete code change.}

### 🟡 Warning

{Same format.}

### 🟢 Info / Best Practice

{Same format.}

## Priority Fee Recommendation

Based on recent network conditions:
- **Low priority:** {x} micro-lamports/CU
- **Medium priority:** {y} micro-lamports/CU
- **High priority:** {z} micro-lamports/CU

Recommend dynamically fetching via `getRecentPrioritizationFees` targeting the
program addresses involved.

## Recommended Architecture

{ASCII or mermaid diagram showing the ideal transaction lifecycle:
  User Action → Build Tx → Simulate → Sign → Send → Confirm → UI Feedback}

## Next Steps

- [ ] {Actionable item 1}
- [ ] {Actionable item 2}
- [ ] {Actionable item 3}
```

---

## Step 4 — Offer Follow-Up

After delivering the report, offer:

1. **"Want me to scaffold the fixed components?"** → Load
   [scaffold-ui.md](./scaffold-ui.md).
2. **"Want me to add gasless transactions?"** → Load
   [gasless-flow.md](./gasless-flow.md).
3. **"Want me to fix these issues in your codebase directly?"** → Proceed to
   edit the user's files using the findings above.
