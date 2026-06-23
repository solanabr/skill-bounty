# Versioned Transactions & Address Lookup Tables

## Why this matters
A Solana transaction must fit in a single UDP packet: **1232 bytes**. Every account referenced in
a transaction costs 32 bytes in the message just to list its pubkey, before any instruction data.
A transaction touching 30+ unique accounts (common for multi-hop swaps, CPIs through several
programs) can blow this limit even though every individual instruction is small. Symptoms:
`Transaction too large`, or a serializer throwing on encode.

**Address Lookup Tables (ALTs)** let a transaction reference accounts by a 1-byte index into an
on-chain table instead of the full 32-byte pubkey, collapsing the per-account cost from 32 bytes
to 1 byte for any account that's in a table.

## Always default to v0 transactions
Legacy transactions (`Transaction` in web3.js) cannot use ALTs at all. There is no cost to using
a versioned (`VersionedTransaction`, message version 0) transaction even when you don't need an
ALT yet - so default to v0 unconditionally rather than starting legacy and migrating later.

```ts
import { TransactionMessage, VersionedTransaction } from "@solana/web3.js";

const message = new TransactionMessage({
  payerKey: feePayer,
  recentBlockhash: blockhash,
  instructions,
}).compileToV0Message(lookupTables); // [] if no ALTs needed yet

const tx = new VersionedTransaction(message);
tx.sign([signerKeypair]);
```

## Creating and extending an ALT
ALTs are created and populated via `AddressLookupTableProgram`, and take effect **one slot after**
the extend transaction lands - you cannot create, extend, and use a table's new entries in the
same transaction or even the immediately following one without that delay.

```ts
import { AddressLookupTableProgram } from "@solana/web3.js";

const [createIx, lookupTableAddress] = AddressLookupTableProgram.createLookupTable({
  authority: authorityPubkey,
  payer: payerPubkey,
  recentSlot: await connection.getSlot(),
});

const extendIx = AddressLookupTableProgram.extendLookupTable({
  payer: payerPubkey,
  authority: authorityPubkey,
  lookupTable: lookupTableAddress,
  addresses: [...accountsToCache], // up to 256 total entries per table
});

// Send createIx + extendIx, WAIT for it to land and one slot to pass,
// THEN fetch the table and use it in a v0 message.
const lookupTableAccount = (await connection.getAddressLookupTable(lookupTableAddress)).value;
```

Practical notes:
- A table holds up to **256 addresses**.
- A single transaction can reference **multiple tables**.
- Tables are **shared, reusable infrastructure** - for a protocol/integration you build against
  repeatedly (a specific AMM pool, a specific set of mints), create the table once and reuse it
  across all future transactions touching those accounts, rather than creating one per transaction.
- Check whether the protocol you're integrating with **already publishes a public ALT** for its
  core accounts (common for major DEXs/lending protocols) before creating your own - reusing
  theirs saves rent and setup latency.

## Deciding when you actually need one
Don't reach for an ALT pre-emptively on every transaction - it adds the one-slot-delay setup cost
and ongoing lookup-table-rent for accounts you may only touch once. Rule of thumb:
- **<~20 unique accounts, used once** → plain v0 message, no ALT.
- **20+ unique accounts**, OR a known/fixed set of accounts you'll **reuse across many future
  transactions** (a pool's accounts, a protocol's program-derived addresses) → ALT is worth it.
- If you're not sure whether you'll hit the size limit, just try compiling the v0 message without
  a table first - the compile/serialize step will tell you definitively if it's too large.

## Common mistakes
- Trying to use a freshly-extended ALT in the very next transaction without waiting a slot - the
  lookup will fail or silently resolve stale data on some RPCs.
- Forgetting that **static account keys still count** - only accounts *moved into* the lookup
  table get the byte-size benefit; the payer and any signer keys always remain in the message as
  full pubkeys.
- Creating a brand-new ALT per transaction instead of a shared, reusable one - wastes rent and
  adds avoidable latency to every single transaction's critical path.
