# v0 transaction composition and compatibility

## Compile from live table state

Use a table account fetched from the intended cluster and RPC endpoint. Do not
construct a v0 message from an address list copied from a README or cached for
an arbitrary period.

With `@solana/web3.js`, the core pattern is:

```ts
const lookup = await connection.getAddressLookupTable(tableAddress);
if (!lookup.value) throw new Error("ALT missing on the selected cluster/RPC");

const { blockhash } = await connection.getLatestBlockhash();
const message = new TransactionMessage({
  payerKey: payer.publicKey,
  recentBlockhash: blockhash,
  instructions,
}).compileToV0Message([lookup.value]);

const transaction = new VersionedTransaction(message);
transaction.sign([payer]);
```

This only compiles a message. It is not a waiver for simulation, wallet
compatibility checks, expiry handling, or signer review.

## Signers stay static

Before presenting a transaction to a wallet, inspect the compiled message:

- The payer and every signer must be static account keys.
- Loaded addresses must match the reviewed manifest/table version.
- Writability must match the instruction design.
- The expected program IDs and PDAs must be present.

Never “fix” a missing signer by adding it to an ALT. A lookup-loaded account
cannot satisfy a message signature requirement.

## Client and RPC compatibility

Versioned messages require v0-aware signing, simulation, decoding, and
transaction-history paths. A compatibility plan should cover:

- Wallet capability and signing behavior for `VersionedTransaction`.
- RPC behavior for simulation and send.
- Indexer/explorer decoding with `maxSupportedTransactionVersion: 0` where
  transaction responses may contain v0 messages.
- Support/analytics pipelines that must resolve `loadedAddresses` and
  `addressTableLookups`, not only static account keys.

When reading a v0 transaction, retain both the static keys and resolved loaded
addresses; a static-only decoder can produce a misleading account map.

## Simulation checklist

Simulate the exact v0 message after fetching the current table. Save:

```text
cluster, RPC endpoint, slot, blockhash, table address, table authority/state,
compiled message version, static keys, loaded writable keys, loaded readonly
keys, log messages, units consumed, error, and simulation timestamp.
```

Compare the compiled account map to the pre-ALT path. An ALT should change wire
encoding, not application semantics.

## Error triage

| Symptom | Evidence to gather first | Safe next step |
| --- | --- | --- |
| Table not found | Cluster, RPC, table address, cache age | Re-fetch from the intended endpoint; do not fallback to an arbitrary table. |
| Address missing immediately after extension | Extension slot, fetch slot, `last_extended_slot` | Wait for a later slot, re-fetch, and recompile. |
| Wallet rejects message | Wallet/version, serialized message version, signer map | Route to a supported fallback; do not ask users to sign altered bytes. |
| Indexer shows wrong accounts | Raw response, `addressTableLookups`, `loadedAddresses` | Update decoder to resolve loaded addresses before classifying the transaction. |
| User failures after rollout | Table version/path metric and simulation evidence | Halt new ALT traffic; preserve the prior path while isolating the regression. |
