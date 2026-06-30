# Simulation & Balance Diffing

Static analysis reads the *instructions*; simulation reads the *result*. `simulateTransaction` runs the transaction against an RPC node without submitting it, and — with the right config — returns post-execution account state. tx-guard diffs the owner's pre/post balances so you see the actual net effect, including anything hidden inside a CPI.

## When simulation runs

`guard()` simulates when **both** are provided:

- `options.connection` — any `@solana/web3.js` `Connection` (or a compatible object exposing `simulateTransaction` + `getMultipleAccountsInfo`)
- `policy.ownerPubkey` — so balance changes can be attributed to the owner

Without a connection, only static analysis runs (`result.simulated === false`). Without `ownerPubkey`, simulation is skipped with an `info` finding telling you to set it.

## What it does

1. Fetches **pre-state** for the watched accounts via `getMultipleAccountsInfo`.
2. Calls `simulateTransaction(tx, { sigVerify: false, replaceRecentBlockhash: true, accounts: { encoding: "base64", addresses: [...] } })`.
3. Reads **post-state** from the returned `accounts` and diffs:
   - **Native lamports** of the owner account → `ownerLamportDelta` (negative = SOL left).
   - **SPL token amount** of each watched token account → `ownerTokenDeltas[mint]` (negative = tokens left). Token amount is read from byte offset 64 (`u64` LE) of the token account; the mint from offset 0.
4. Emits findings:

| Condition | Finding | Severity |
|-----------|---------|----------|
| Simulation throws / RPC error | `SIMULATION_FAILED` | warn (falls back to static) |
| `value.err` set (tx would revert) | `SIMULATION_ERROR` | warn |
| Owner native balance drops | `SIM_NATIVE_OUTFLOW` | warn |
| Owner token balance drops | `SIM_TOKEN_OUTFLOW` | warn |

These feed the verdict like any other finding, and policy can compare a simulated outflow against `maxLamportsOut` (it uses the larger of static and simulated outflow).

## Watching token accounts

The owner's **native** account is always watched. To diff SPL balances, pass the owner's token accounts (ATAs) explicitly:

```ts
const result = await guard(tx, {
  connection,
  policy: { ownerPubkey: wallet.publicKey.toBase58() },
  ownedTokenAccounts: [usdcAta, bonkAta],   // base58 strings or PublicKeys
});
console.log(result.simulation?.ownerTokenDeltas); // { "<mint>": -250000, ... }
```

Tip: derive the ATA with `getAssociatedTokenAddressSync(mint, owner)` from `@solana/spl-token`, or read the owner's token accounts via `getParsedTokenAccountsByOwner` and pass the ones you care about.

## Why simulation is the backstop for static analysis

- **Unverified programs**: static analysis flags an unknown program but can't read its intent. Simulation shows whether it actually drains the owner. A tx that *looks* scary but nets zero owner outflow will show no `SIM_*_OUTFLOW`; one that hides a drain inside a CPI will.
- **Address Lookup Tables**: accounts the static layer couldn't resolve offline are fully resolved by the node during simulation, so the balance diff is still correct.
- **Net-of-everything**: fees, rent, multiple instructions, and CPIs all collapse into the observed delta.

## RPC notes

- `replaceRecentBlockhash: true` lets you simulate an unsigned/stale transaction without a fresh blockhash.
- `sigVerify: false` because the agent hasn't signed yet — that's the whole point.
- Some RPCs rate-limit the `accounts` return field; any decent provider (Helius, Triton, Solana mainnet-beta) supports it. If `accounts` comes back empty, deltas are `null` and only `SIMULATION_ERROR`/log-based findings apply — static analysis still stands.
- Simulation reflects current chain state; it is the best available predictor but not a guarantee of the state at land time. Combine with a tight `recipientAllowlist`/cap for funds-handling agents.
