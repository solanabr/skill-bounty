---
name: solana-tx-landing
description: Use when a Solana transaction fails to land, times out, gets dropped, errors with "Transaction was not confirmed", "block height exceeded", "blockhash not found", or when the user asks to "optimize priority fees", "set compute unit limit/price", "use address lookup tables", "land transactions reliably", "avoid failed transactions during congestion", "build a Jito bundle", "guarantee transaction landing", or "speed up transaction confirmation" on Solana. Covers the full transaction-delivery pipeline: compute budget instructions, priority fee estimation, versioned transactions + address lookup tables (ALTs), retry/confirmation strategy around blockhash expiry, durable nonces, and Jito bundle submission for guaranteed landing during congestion.
user-invocable: true
license: MIT
compatibility: Works with @solana/kit, @solana/web3.js, or any RPC client (curl-friendly). No special toolchain required.
metadata:
  author: solana-tx-landing contributors
  version: 1.0.0
---

# Solana Transaction Landing & Fee Optimization

## What this Skill is for
Solana transactions don't fail because the logic is wrong - they fail to *land*. This Skill is
for the operational layer between "I built a valid transaction" and "it's confirmed on-chain":

- Transaction is dropped, times out, or returns `TransactionExpiredBlockheightExceededError`
- Transaction lands too slowly, or not at all, during network congestion
- User wants to set compute unit (CU) limits/prices instead of relying on defaults
- Transaction is too large (account list exceeds the 1232-byte packet limit) → needs ALTs
- User wants near-guaranteed landing during congestion or for time-sensitive (MEV-adjacent) ops
- User asks "why does my transaction keep failing" with no on-chain program error

This Skill does **not** cover writing program logic, IDLs, or client SDK setup - see a
program-development skill (e.g. Anchor/Pinocchio) for that. This is purely about getting an
already-correct transaction onto the chain reliably and cheaply.

## Mental model: the landing pipeline
Every transaction passes through five decision points. Treat failures as belonging to one of
these, not as a single undifferentiated "it didn't work":

1. **Compute budget** - did you request enough CUs, and not absurdly more than needed?
2. **Priority fee** - did you pay enough for the *current* leader's fee market, not yesterday's?
3. **Size/shape** - does the transaction fit in one packet, or does it need an ALT?
4. **Submission path** - plain RPC `sendTransaction`, multi-RPC fanout, or Jito bundle?
5. **Confirmation loop** - are you resubmitting correctly within blockhash validity, or silently
   giving up / retrying past expiry?

## Quick triage
- If Bash is available, run [commands/debug-stuck-tx.md](../commands/debug-stuck-tx.md) for a
  live read of a specific signature instead of guessing from symptoms alone - it queries real
  chain state via public RPC.
- Confirmed once but client reports it as failed → confirmation polling bug, see
  [retry-confirmation.md](references/retry-confirmation.md).
- `Transaction too large` / `encoding overruns Uint8Array` → see
  [versioned-tx-alts.md](references/versioned-tx-alts.md).
- Lands eventually but slowly, or `0x1`/`block height exceeded` under load → priority fee too low,
  see [priority-fees.md](references/priority-fees.md).
- `exceeded CUs meter at BPF instruction` → CU limit too low, see
  [compute-budget.md](references/compute-budget.md).
- Needs to land *no matter what* (liquidations, arbitrage, NFT mints at open) → see
  [jito-bundles.md](references/jito-bundles.md).
- Long-lived or offline-signed transaction that must stay valid for hours/days → durable nonce,
  see [retry-confirmation.md](references/retry-confirmation.md#durable-nonces).

## Default recipe (apply unless the user's case needs something more specific)
For a typical transaction sent from an online agent/backend:

1. **Simulate first.** Run `simulateTransaction` (or `getComputeUnitLimit`-style simulate) against
   the exact transaction you're about to send to get the real CU consumption - don't guess.
2. **Set an explicit CU limit** via `ComputeBudgetProgram.setComputeUnitLimit` to
   `simulated_units * 1.1` (10% headroom), never the 200k-per-instruction default for anything
   beyond a trivial transfer. See [compute-budget.md](references/compute-budget.md).
3. **Set an explicit CU price** via `ComputeBudgetProgram.setComputeUnitPrice`, derived from
   `getRecentPrioritizationFees` over the accounts you're writing to - not a flat constant.
   See [priority-fees.md](references/priority-fees.md).
4. **Use a versioned (v0) transaction.** Default to v0 even when you don't need an ALT yet - it
   costs nothing and means you don't have to re-architect when the account list grows. Reach for
   an ALT once you have >~20 unique accounts. See [versioned-tx-alts.md](references/versioned-tx-alts.md).
5. **Fetch a fresh blockhash immediately before send**, not reused from an earlier step, and track
   its `lastValidBlockHeight`. Confirm with a polling loop bounded by that height, not a fixed
   timeout. See [retry-confirmation.md](references/retry-confirmation.md).
6. **Only reach for Jito bundles** when (a) ordering/atomicity across transactions matters, or
   (b) you need landing odds beyond what a well-priced normal transaction gets you during
   congestion. Don't default to bundles for routine transfers - they add latency and tip cost.
   See [jito-bundles.md](references/jito-bundles.md).

## Agent safety guardrails
- **Never silently bump fees in a loop without a ceiling.** Always cap the maximum priority fee
  (in lamports or as a multiple of the simulated base fee) you're willing to pay, and surface that
  cap to the user before retrying.
- **Never resubmit a transaction whose blockhash has expired without rebuilding it.** A transaction
  signed against an expired blockhash will never land; rebuild, re-simulate, re-sign.
- **Never assume "no error returned from sendTransaction" means confirmed.** `sendTransaction`
  only confirms the RPC node accepted it for relay - always poll for actual confirmation/finality.
- **Treat duplicate-submission risk explicitly.** If you retry the *same* signed transaction across
  multiple RPCs/leaders, that's safe (idempotent - only one copy can land). If you *rebuild* the
  transaction on retry (new blockhash), the old one may still land later - check for both before
  assuming failure and double-spending logic-side.

## Progressive disclosure (read when needed)
- Compute budget instructions (CU limits, simulation-based sizing): [compute-budget.md](references/compute-budget.md)
- Priority fee estimation strategy (market-based, not static): [priority-fees.md](references/priority-fees.md)
- Versioned transactions + Address Lookup Tables: [versioned-tx-alts.md](references/versioned-tx-alts.md)
- Retry & confirmation strategy, blockhash expiry, durable nonces: [retry-confirmation.md](references/retry-confirmation.md)
- Jito bundles for guaranteed landing / atomic multi-tx ordering: [jito-bundles.md](references/jito-bundles.md)
- Simulation-driven preflight workflow: [simulation.md](references/simulation.md)

## Live commands and specialist agents
- [commands/debug-stuck-tx.md](../commands/debug-stuck-tx.md) - live signature diagnosis via
  public RPC
- [commands/optimize-fees.md](../commands/optimize-fees.md) - live priority-fee recommendation
  from current network data
- [commands/network-health.md](../commands/network-health.md) - live network-wide congestion
  snapshot (real TPS, slot time) for context before tuning a single transaction's fee
- [agents/tx-landing-debugger.md](../agents/tx-landing-debugger.md) - reactive diagnosis of a
  failed/stuck transaction
- [agents/fee-strategist.md](../agents/fee-strategist.md) - proactive CU/fee/ALT policy design
  before shipping
- [agents/bundle-engineer.md](../agents/bundle-engineer.md) - Jito bundle construction specialist
- [agents/tx-landing-guide.md](../agents/tx-landing-guide.md) - teaches the underlying concepts
- [rules/typescript.md](../rules/typescript.md) - glob-scoped TS coding standards enforcing the
  patterns above automatically when matching files are edited
- [examples/land-a-transaction.ts](../examples/land-a-transaction.ts) - runnable devnet demo of
  the default recipe (naive vs. optimized send)
- [examples/jupiter-reliable-swap.md](../examples/jupiter-reliable-swap.md) - worked example of
  this skill layered on top of a real Jupiter swap integration
