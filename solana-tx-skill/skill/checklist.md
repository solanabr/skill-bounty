# The Reliability Checklist & "Why Didn't It Land?" Decision Tree

Two tools: a checklist to build a send path right, and a decision tree to diagnose one that failed.

## Part 1 — Build Checklist (audit any sending pipeline against this)

**Construction**
- [ ] Transaction is **v0** (`version: 0`), not legacy, unless there's a reason. ([versioned-tx-luts.md](versioned-tx-luts.md))
- [ ] Instruction list built first, **simulated** before sending. ([simulation.md](simulation.md))
- [ ] Fits under **1,232 bytes**; ALT used if account-heavy. ([versioned-tx-luts.md](versioned-tx-luts.md))

**Compute & fees**
- [ ] CU limit set from **simulation × ~1.1**, not a constant, not 1.4M. ([compute-budget.md](compute-budget.md))
- [ ] CU price set from a **fee oracle scoped to writable accounts**, with a **hard ceiling**. ([priority-fees.md](priority-fees.md))
- [ ] Budget instructions **prepended** before program instructions.

**Lifetime & sending**
- [ ] Fresh blockhash + `lastValidBlockHeight` captured. ([sending-and-confirming.md](sending-and-confirming.md))
- [ ] Retry **re-sends the same signed bytes**; rebuild only **after expiry**.
- [ ] `maxRetries: 0` on the RPC call if running a manual loop.
- [ ] `skipPreflight: true` **only** because the tx was already simulated.
- [ ] Confirm at **`confirmed`** (or `finalized` for irreversible value), never `processed`.
- [ ] **Program errors stop**; only expiry retries. (Two-strike rule.)

**Resilience**
- [ ] Fee payer has enough SOL for fee + rent.
- [ ] Multi-RPC failover for high-stakes paths.
- [ ] Jito bundle/tip path for atomic/competitive flows. ([jito-bundles.md](jito-bundles.md))
- [ ] Logs requested-vs-used CU and fee-vs-landing for tuning.

## Part 2 — "Why didn't my transaction land?" Decision Tree

Start from the symptom.

### A. No signature / send threw immediately
- RPC rejected the send. Check the error:
  - `BlockhashNotFound` → blockhash already stale at send time; you built too slowly or used a wrong commitment for `getLatestBlockhash`. Rebuild and send promptly.
  - Preflight failure (`SendTransactionPreflightFailure`) → a **program/account error**. Decode `err`/`logs`. ([simulation.md](simulation.md)) This is deterministic — fix the transaction, don't retry.
  - Network/timeout → transient; retry the send.

### B. Got a signature, but it never confirms (the classic "dropped")
Almost always **expiry**: the blockhash died before the tx landed.
- Were you **re-broadcasting** the same signed tx every ~2s? If you sent once and waited, it was likely evicted from the mempool. Re-send on an interval. ([sending-and-confirming.md](sending-and-confirming.md))
- Did `currentBlockHeight` pass `lastValidBlockHeight`? Then it expired → rebuild with a fresh blockhash and **raise the priority fee** on the retry.
- Under contention on a **hot account**? A native fee may never win → switch to a **Jito tip/bundle**. ([jito-bundles.md](jito-bundles.md))
- Priority fee too low for the writable accounts touched? Re-estimate scoped to those accounts. ([priority-fees.md](priority-fees.md))

### C. Confirmed but `err` is set (landed and failed)
The transaction landed but the program rejected it — you paid the fee.
- Decode `InstructionError` / `Custom` code against the program's error enum/IDL. ([simulation.md](simulation.md))
- You **skipped preflight without simulating**. Add simulation so this is caught before broadcast.

### D. "Transaction too large"
- Too many accounts/instructions for 1,232 bytes → move accounts into an **ALT** and use v0. ([versioned-tx-luts.md](versioned-tx-luts.md))

### E. "Exceeded compute budget" / `ComputeBudgetExceeded`
- CU limit too low → estimate from simulation and add headroom. ([compute-budget.md](compute-budget.md))

### F. Lands inconsistently (sometimes yes, sometimes no)
- Variable contention on a writable account → dynamic fee bidding with retry step-up, or Jito.
- Fee at the edge of the local market → raise the percentile / level.
- Single RPC with poor landing rate → add redundancy.

### G. Couldn't sign in time / blockhash kept expiring before submission
- Long signing ceremony (cold/multisig) → use a **durable nonce**, not a recent blockhash. ([durable-nonces.md](durable-nonces.md))

## Diagnostic data to collect

When debugging, gather: the signature (if any), the raw `err` and `logs`, the requested CU limit, `unitsConsumed`, the CU price bid, the blockhash + `lastValidBlockHeight`, the writable accounts, and whether preflight was skipped. That set resolves almost every case above.
