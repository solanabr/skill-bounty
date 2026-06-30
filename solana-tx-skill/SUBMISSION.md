# Submission: `solana-tx-skill` — the reliability layer for landing Solana transactions

**Canonical repo:** `https://github.com/mayor01234/solana-tx-skill`
**License:** MIT · **Structure:** mirrors [`solana-game-skill`](https://github.com/solanabr/solana-game-skill) · **Status:** tested (27/27), typechecked against real `@solana/kit` v2, runnable CLI

> The files in this PR are a vendored snapshot of the canonical repo for review visibility. The canonical repo is the source of truth.

---

## The problem it solves

Getting a Solana transaction *built* is easy and well-covered. Getting it **confirmed on mainnet** is where teams lose hours and lamports — and it is the single most common operational failure builders hit. The failure modes are a cluster, not one bug:

- **Dropped transactions** — sent once, evicted from the mempool, never re-broadcast.
- **Blockhash expiry** — the tx outlives its ~150-slot window because retries rebuilt (new signature) instead of re-sending the same signed bytes.
- **Under-budgeted compute** — relying on the implicit 200k-CU default, or hardcoding 1.4M, instead of sizing from simulation.
- **Mis-bid priority fees** — bidding a network-wide average into a **per-account** (local) fee market, so you under- or over-pay for the accounts you actually write to.
- **Silent land-and-revert** — `skipPreflight: true` without simulating, so you pay for transactions that were always going to fail.
- **Confirming at `processed`** — treating a droppable status as final.

During the 2024 congestion episodes a majority of non-vote transactions were failing to land, and the standard "send-and-pray" loop most projects ship makes this worse, not better. The existing ecosystem addresses **one slice each** — a priority-fee helper here, a Jito bundle snippet there — and leaves the builder to stitch the lifecycle together (usually wrong).

## What it does (capabilities)

One skill that owns the **entire** land-it-and-prove-it lifecycle, and knows when to reach for each tool:

- **Compute right-sizing** — CU limit from simulation × ~1.1, never a constant; capped at the protocol max.
- **Account-scoped priority fees** — Helius `getPriorityFeeEstimate` or native `getRecentPrioritizationFees`, scoped to the *writable* accounts, always with a mandatory hard ceiling.
- **Blockhash-lifetime-aware send/confirm/retry** — re-broadcast the *same* signed tx within the window; rebuild + step the fee up only after expiry; stop on deterministic program errors.
- **Jito bundles** — atomic multi-tx, MEV/sandwich resistance, revert protection (`bundleOnly`), tip sizing from the live tip floor.
- **Versioned tx + Address Lookup Tables** — for the "transaction too large" wall.
- **Durable nonces** — offline / delayed signing without blockhash expiry.
- **Simulation-first** — validate and decode errors before spending a fee.
- **`tx-doctor` — a diagnosis engine.** Feed it a live signature (or a raw error) and it runs the "why didn't it land" decision tree, classifies the failure as *transient / deterministic / config*, and prints the exact fix and which skill file to read.

## Novelty — the reliability *layer*, not another slice

Individual pieces exist scattered across the ecosystem (Helius documents fee estimation; Jito ships a bundle SDK). **No existing kit skill owns the full lifecycle as one tested, tooled unit, and none ship a diagnostic that root-causes a failed signature.** This skill sits across the seam where naive code breaks — RPC infrastructure × local fee markets × MEV (Jito) — which is exactly why a single-domain helper can't solve it.

It is also distinct from the transaction-*safety* submissions in this bounty (e.g. `solana-tx-guard` / `solana-counterparty-gate`): those decide **whether you should sign** a transaction (pre-sign guardrails, counterparty risk). This decides **how to make a transaction you've chosen to send actually land — and diagnoses it when it doesn't.** Complementary, not overlapping.

## Repository structure (mirrors the reference skill)

```
skill/
  SKILL.md            router + the standard send pipeline + progressive disclosure
  fundamentals.md     fee model, CU, local fee markets, limits
  compute-budget.md   right-sizing CU (Kit + legacy)
  priority-fees.md    account-scoped estimation (Helius / native / providers)
  sending-and-confirming.md   send, confirm, retry, blockhash lifetime
  jito-bundles.md     bundles, tips, revert protection, statuses
  versioned-tx-luts.md   v0 transactions + Address Lookup Tables
  durable-nonces.md   offline / delayed signing
  simulation.md       validate before spend; decode errors
  checklist.md        build checklist + "why didn't it land" decision tree
  error-reference.md  error string/code → category → cause → fix
  resources.md        source-of-truth links
agents/      tx-optimizer (design a send path) · tx-debugger (root-cause a failure)
commands/    /diagnose-tx · /audit-send-path
rules/       typescript-tx.md (TS guardrails for sending code)
examples/reliable-send/   runnable reference + tested core + tx-doctor CLI
install.sh · install-custom.sh · README.md · CLAUDE.md · LICENSE
```

## Quality — tested, not asserted

The risky decisions are isolated in a pure core and covered. Reproduce it:

```bash
cd examples/reliable-send
npm install
npm run typecheck     # strict tsc against the REAL @solana/kit v2 types — passes
npm test              # vitest — 27/27 passing (CU sizing, fee clamp, step-up, diagnosis tree)

# diagnose offline (no network):
npx tsx bin/tx-doctor.ts --err '{"InstructionError":[1,"ComputeBudgetExceeded"]}'
#   → CONFIG · CU limit too low · estimate from sim × 1.1 · read skill/compute-budget.md

# diagnose a live signature:
SOLANA_RPC_URL=https://your-rpc npx tsx bin/tx-doctor.ts <signature>
```

- **`reliableSend()`** — the standard pipeline as a drop-in, typed primitive, so builders adopt the correct path instead of copying a snippet.
- **Pure unit-tested core** — `sizeComputeUnits`, `clampPriorityFee`, `stepUpFee`, `percentileFee`, `diagnose` — 27 vitest cases.
- **Dry-run / read-only by default** — nothing spends funds without an explicit signer.

## Fit

- ✅ **MIT licensed**, ready to merge or submodule into the kit.
- ✅ **Mirrors `solana-game-skill`** — `SKILL.md` router → progressive `.md` modules, `agents/` `commands/` `rules/`, `install.sh` + `install-custom.sh`, clear README.
- ✅ **Progressive / token-efficient** — `SKILL.md` routes; each module loads only when its task is in play.
- ✅ **No vendor lock-in** — native `getRecentPrioritizationFees` path needs no API key; Helius/Triton/QuickNode are optional upgrades.
- ✅ **Current to the 2026 stack** — `@solana/kit` (web3.js v2) factories, `@solana-program/compute-budget`, current Jito Block Engine endpoints, current Helius fee API.
- ✅ **Addon by design** — extends [`solana-dev-skill`](https://github.com/solana-foundation/solana-dev-skill); delegates program authoring, wallet/framework setup, and program security to the core skill.

## Canonical references

- Solana docs — retrying transactions, compute budget, prioritization fees, durable nonces, Address Lookup Tables
- `@solana/kit` (web3.js v2) transaction & RPC API
- Helius — `getPriorityFeeEstimate`
- Jito — Block Engine bundles, tip accounts, tip floor (`bundles.jito.wtf`)

Full link list in [`skill/resources.md`](skill/resources.md).
