# Pre-flight checklist

Run this **before** signing/sending to prevent the failure instead of debugging
it afterward. Most "random" failures are one of these boxes left unchecked.
If a box fails, jump to the linked file.

## 1. Blockhash & lifetime
- [ ] Fetched a **fresh** blockhash (`getLatestBlockhash`) right before send.
- [ ] Captured `lastValidBlockHeight` and confirm against it (not a fixed
      timeout). Blockhash is valid ~150 blocks (~60–90s).
- [ ] For offline/multisig/long-lived txs: using a **durable nonce** instead.
      → `landing-transactions.md`

## 2. Fee payer & funding
- [ ] Fee payer is set and holds enough SOL for **base fee + priority fee**.
- [ ] Any account being **created** is funded to its rent-exempt minimum
      (`getMinimumBalanceForRentExemption(space)`). → `common-failures.md`

## 3. Signers
- [ ] Every account marked `isSigner` actually signs (fee payer included).
- [ ] PDA "signers" are authorized via `invoke_signed` seeds, not a keypair.
      → `common-failures.md` ("unauthorized signer")

## 4. Account metas & existence
- [ ] `isWritable` / `isSigner` flags are correct for every account.
- [ ] Referenced accounts **exist and are initialized** on the **target
      cluster** (devnet vs mainnet-beta vs testnet).
- [ ] Program IDs are correct for the cluster. → `common-failures.md`
- [ ] For SPL token transfers: the **Associated Token Account** exists for
      both sides (`createAssociatedTokenAccountIdempotent` / `--fund-recipient`).

## 5. Amounts & data
- [ ] Token/lamport amounts are in **base units** (`uiAmount * 10**decimals`),
      not UI decimals. → `diagnose-errors.md` (token `0x1` InsufficientFunds)
- [ ] Instruction data / args match the program's current IDL.

## 6. Compute & priority
- [ ] Explicit **compute-unit limit** set from a simulation's `unitsConsumed`
      + ~10–20% margin (don't rely on the 200k/ix default). → `landing-transactions.md`
- [ ] **Priority fee** (`setComputeUnitPrice`) sized to current congestion via
      `getRecentPrioritizationFees` or a provider estimate. → `landing-transactions.md`

## 7. Transaction shape
- [ ] Correct version: legacy vs **v0** (required if using Address Lookup Tables).
- [ ] Serialized size ≤ **1232 bytes**. → `common-failures.md` ("transaction too large")

## 8. Final gate
- [ ] **`simulateTransaction` passes clean** (no `err`, expected logs,
      `unitsConsumed` within the set limit). Never skip this.
      → `simulate-and-logs.md`

---

**If any box fails:**

| Failing area | Go to |
|---|---|
| Blockhash, fees, compute, retries, durable nonce | `landing-transactions.md` |
| An error code / message to decode | `diagnose-errors.md` |
| A specific symptom string | `common-failures.md` |
| How to simulate / read the logs | `simulate-and-logs.md` |
