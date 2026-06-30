# Troubleshooting: transactions that won't land

A systematic checklist when a Solana transaction fails to confirm. Work top to bottom.

## 1. Is it actually dropped, or did it land?

Before doing anything, check the signature:

```ts
const { value } = await connection.getSignatureStatuses([signature]);
console.log(value[0]); // null = never landed; otherwise confirmationStatus + err
```

If `value[0]` is non-null with no `err`, it landed — stop. **Never re-sign with a new blockhash before confirming the old signature is dead**, or you risk executing the action twice.

## 2. Is the blockhash fresh and confirmed against the right height?

- Fetch with `getLatestBlockhash("finalized")` immediately before building.
- Confirm against the returned `lastValidBlockHeight`, not a wall-clock timeout.
- A blockhash is valid for ~150 slots (~60–90s). If you build, then do slow async work before sending, it may already be near expiry.

## 3. Is the priority fee high enough for current conditions?

- A hardcoded `microLamports: 1` is effectively "no priority" and is dropped first under load.
- Re-estimate per send (`getRecentPrioritizationFees` or Helius `getPriorityFeeEstimate`).
- During spikes, the 50th percentile may not be enough — go to 75th or use Helius `VeryHigh`.

## 4. Is the compute unit limit correct?

- `Computational budget exceeded` → limit too low. Simulate, read `unitsConsumed`, set `unitsConsumed × 1.1`.
- A limit far higher than needed wastes priority fee (cost = limit × price) and can hurt scheduling. Right-size it.

## 5. Are you fighting the RPC's own retry logic?

- Use `skipPreflight: true` and `maxRetries: 0`, then rebroadcast the **same serialized bytes** yourself every ~2s.
- The default RPC retry behavior silently gives up under load. Owning the loop is the single biggest reliability win.

## 6. Should this be a Jito bundle instead?

Switch to a bundle if you need:
- atomic multi-transaction execution (all-or-nothing),
- MEV / sandwich protection,
- or just a higher land probability via the tip auction.

Bundle-specific failures:

| Symptom | Fix |
|---|---|
| Bundle status `Invalid` | Malformed tx, expired blockhash, or >5 txns. Rebuild. |
| Bundle status `Failed` / never lands | Tip too low → raise to 75th percentile of `tip_floor`. |
| Bundle rejected immediately | Tip not in the last tx, tip < 1000 lamports, or tip account referenced via an ALT. |
| `429` from block engine | Rate limited (1 req/s/IP/region). Back off or authenticate. |

## 7. RPC quality

Public endpoints (`api.mainnet-beta.solana.com`) are heavily rate-limited and drop sends under load. For anything production, use a dedicated provider (Helius, Triton, QuickNode). Send to a **staked connection** if available — staked RPCs forward directly to the leader and land more reliably.

## Quick reference: the reliable send recipe

1. `getLatestBlockhash("finalized")`
2. simulate → size CU limit (`unitsConsumed × 1.1`)
3. estimate priority fee → `setComputeUnitPrice`
4. sign once
5. send with `skipPreflight: true, maxRetries: 0`
6. loop: poll status; if not confirmed and blockhash still valid, rebroadcast same bytes; stop on confirm or expiry
7. on expiry, verify status before any re-sign
