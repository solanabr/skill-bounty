---
name: solana-wallet-ux
description: Use this skill whenever a user is building a Solana dApp frontend and needs wallet connection, transaction signing UX, error recovery, confirmation states, priority fees, mobile deep links, or multi-transaction flows — even if they don't explicitly say "wallet UX." Covers Phantom, Solflare, and Backpack with @solana/kit v6.x.
user-invocable: true
---

# Solana Wallet UX & Transaction Interaction Patterns

> **Extends**: [solana-dev-skill](https://github.com/solana-foundation/solana-dev-skill) — Core Solana development (programs, frontend SDK mechanics, testing, security)

## What This Skill Is For

Use this skill when the user asks for:

### Wallet Connection UX
- Multi-wallet detection and selection UI (Phantom, Solflare, Backpack)
- Auto-reconnect and session persistence after page refresh
- Wallet switching mid-session (account-change handling, state reset)
- "Wallet not installed" fallback UX
- Connection timeouts and retry logic
- Feature detection across wallets (signMessage, signTransaction, signAndSendTransaction)

### Transaction Preview UX
- Showing users what will happen BEFORE they sign (balance changes, token movements, fees)
- Human-readable transaction instruction decoding
- Simulation-based preview via `simulateTransaction`
- What Phantom shows automatically vs what the dApp should show

### Transaction Lifecycle UX
- Confirmation state management (pending → confirmed → finalized)
- When to use processed vs confirmed vs finalized for UI updates
- WebSocket real-time confirmation vs polling
- Timeout and dropped transaction detection

### Error Recovery
- Translating Solana/Anchor error codes into human-readable messages
- Recovery actions per error class (insufficient SOL, rejected, blockhash expired, custom program error)
- Phantom-specific error codes (4001, -32002, 4100, 4900)
- Non-judgmental error messaging and retry flows

### Priority Fee UX
- Estimating and displaying priority fees to users
- Network congestion indicators and warnings
- User-selectable fee tiers (Low/Medium/High)
- When to let Phantom handle fees vs setting them manually

### Retry & Dropped Transactions
- Blockhash expiry handling (60-90 second window)
- Resubmission with fresh blockhash
- Priority fee escalation on congestion
- Preventing duplicate submits (idempotency)

### Mobile Wallet UX
- Phantom deep links for mobile (`phantom.app/ul/`)
- Session tokens and redirect callbacks
- "Wallet not installed" on mobile
- iOS limitations and fallback strategies

### Multi-Transaction Flows
- Address Lookup Tables (256 accounts vs 35)
- Versioned transactions (v0)
- Batch signing (`signAndSendAllTransactions`)
- Sequential vs atomic batch UX
- Partial failure handling

## Default Stack Decisions (Opinionated)

1. **Transaction Library**: `@solana/kit` v6.x (functional, tree-shakable, composable confirmation). NOT legacy `@solana/web3.js` 1.x. Use `@solana/compat` for migration.
2. **Frontend Framework**: React 19 + Next.js 15. App Router with Server Components for initial load, client components for wallet interaction.
3. **Wallet Priority**: Phantom first (dominant Solana wallet), Solflare second, Backpack third. Use Wallet Standard for discovery.
4. **Confirmation Default**: `confirmed` for most UI updates. `finalized` only for critical state reads (balance-dependent decisions, settlement). `processed` only for optimistic previews.
5. **Error Strategy**: Always simulate before signing. Parse Anchor errors from logs via `AnchorError.parse()` or IDL error maps. Provide a recovery action for every error class, not just a message.
6. **Priority Fee Default**: Let Phantom auto-handle fees for standard transactions. Use `getRecentPrioritizationFees` or Helius `getPriorityFeeEstimate` for time-sensitive transactions. Show fee breakdown to users.
7. **Mobile Strategy**: Web-first with Phantom deep links for mobile redirect. Delegate full MWA protocol (React Native) to `solana-mobile` skill.

## Operating Procedure

1. **Classify the Task Layer**

| Layer | Examples | Skill File(s) |
|-------|----------|---------------|
| Wallet connection | Detect wallets, connect, reconnect, switch | [wallet-connection.md](wallet-connection.md) |
| Pre-sign preview | Simulate tx, show balance changes, decode instructions | [tx-preview-ux.md](tx-preview-ux.md) |
| Confirmation UX | Track pending/confirmed/finalized, WebSocket vs poll | [tx-lifecycle-ux.md](tx-lifecycle-ux.md) |
| Error handling | Parse errors, show recovery actions, retry flows | [error-recovery.md](error-recovery.md) |
| Priority fees | Estimate fees, show congestion, user fee selection | [priority-fee-ux.md](priority-fee-ux.md) |
| Dropped/retry | Blockhash expiry, resubmit, fee escalation | [retry-dropped.md](retry-dropped.md) |
| Mobile UX | Deep links, mobile wallet redirect, iOS fallback | [mobile-ux.md](mobile-ux.md) |
| Multi-tx flows | LUTs, versioned txs, batch signing, partial failure | [multi-tx-flows.md](multi-tx-flows.md) |

2. **Delegate SDK Mechanics**: If the task is about provider setup, hook wiring, or transaction *building* (instruction assembly), delegate to `solana-dev-skill → frontend-framework-kit.md`. This skill covers transaction *interaction UX*, not construction.

3. **Delegate Visual Design**: If the task is about component appearance, design system, or layout, delegate to the `solana-frontend-engineer` agent. This skill provides the *behavioral spec* those components implement.

4. **Apply Patterns**: Read the relevant skill file(s) from the table above. Apply the decision frameworks, code templates, and anti-patterns documented there.

5. **Deliverables**: Working code with error handling (never omitted), accessibility annotations (`aria-live` for tx status), and a test plan covering the happy path plus at least: user rejection, insufficient funds, blockhash expiry, and network congestion.

## Progressive Disclosure (Read When Needed)

- [wallet-connection.md](wallet-connection.md) — Full wallet connection lifecycle: provider detection, multi-wallet UI, auto-reconnect, session persistence, wallet switching, "not installed" UX, feature detection, wallet-specific behavior table
- [tx-preview-ux.md](tx-preview-ux.md) — Pre-sign transaction simulation and preview: `simulateTransaction` patterns, balance/token change display, fee breakdown, compute units, human-readable instruction decoding, what Phantom shows vs what dApp should show
- [tx-lifecycle-ux.md](tx-lifecycle-ux.md) — Confirmation lifecycle: processed/confirmed/finalized decision framework, WebSocket `signatureSubscribe` vs polling, timeout handling, UI states per confirmation stage, `enableReceivedNotification` for early feedback
- [error-recovery.md](error-recovery.md) — Error taxonomy and recovery: Solana error format (`InstructionError`, `Custom` codes), Anchor error parsing (6000+ codes, `AnchorError.parse()`, IDL error maps), Phantom error codes (4001, -32002, 4100, 4900), recovery action per error class
- [priority-fee-ux.md](priority-fee-ux.md) — Priority fee UX: `getRecentPrioritizationFees` vs Helius `getPriorityFeeEstimate`, fee tier UI (Low/Medium/High), congestion warnings, when to let Phantom handle vs set manually, Jito tips for time-sensitive txs
- [retry-dropped.md](retry-dropped.md) — Retry and dropped transaction handling: blockhash expiry (60-90s window), `replaceRecentBlockhash` for re-simulation, fee escalation on congestion, idempotency patterns, resubmission with fresh blockhash, `maxRetries` config
- [mobile-ux.md](mobile-ux.md) — Mobile wallet UX: Phantom deep links (`phantom.app/ul/`), session tokens, redirect callbacks, Android intent chooser, "wallet not installed" on mobile, iOS limitations, delegation to solana-mobile for full MWA
- [multi-tx-flows.md](multi-tx-flows.md) — Multi-transaction flows: Address Lookup Tables (256 accounts vs 35), versioned transactions (v0), `signAndSendAllTransactions`, sequential vs atomic batch signing, partial failure UX, `wait_for_commitment_to_send_next_transaction`

## Task Routing Guide

| User asks about... | Primary skill file(s) |
|--------------------|----------------------|
| Wallet connection / disconnection | wallet-connection.md |
| Auto-reconnect after refresh | wallet-connection.md |
| Wallet not installed | wallet-connection.md |
| Wallet switching / account change | wallet-connection.md |
| Feature detection across wallets | wallet-connection.md |
| Transaction preview before signing | tx-preview-ux.md |
| Show users what a transaction does | tx-preview-ux.md |
| Simulate transaction for UX | tx-preview-ux.md |
| Balance change preview | tx-preview-ux.md |
| Human-readable transaction decode | tx-preview-ux.md |
| Confirmation status UI | tx-lifecycle-ux.md |
| Pending / confirmed / finalized states | tx-lifecycle-ux.md |
| WebSocket vs polling for confirmation | tx-lifecycle-ux.md |
| Transaction timeout detection | tx-lifecycle-ux.md |
| Error message design | error-recovery.md |
| Anchor error parsing | error-recovery.md |
| Custom program error translation | error-recovery.md |
| User rejected transaction | error-recovery.md |
| Error recovery actions | error-recovery.md |
| Priority fee display | priority-fee-ux.md |
| Network congestion UX | priority-fee-ux.md |
| Fee tier selection UI | priority-fee-ux.md |
| Let Phantom handle fees | priority-fee-ux.md |
| Dropped transaction | retry-dropped.md |
| Blockhash expired | retry-dropped.md |
| Resubmit transaction | retry-dropped.md |
| Prevent duplicate submits | retry-dropped.md |
| Mobile wallet connection | mobile-ux.md |
| Phantom deep links | mobile-ux.md |
| iOS wallet fallback | mobile-ux.md |
| Address Lookup Tables UX | multi-tx-flows.md |
| Versioned transactions | multi-tx-flows.md |
| Batch signing | multi-tx-flows.md |
| Multiple transactions in sequence | multi-tx-flows.md |
| Partial failure in batch | multi-tx-flows.md |
| **Provider setup, hooks, Kit types** | **Delegate to solana-dev-skill** |
| **Transaction building (instruction assembly)** | **Delegate to solana-dev-skill** |
| **Visual design, component skeleton** | **Delegate to solana-frontend-engineer agent** |
| **Generic React performance** | **Delegate to vercel-labs** |
| **Generic web accessibility** | **Delegate to vercel-labs** |
| **React Native MWA protocol** | **Delegate to solana-mobile** |
| **Swap API integration** | **Delegate to jup-ag** |
