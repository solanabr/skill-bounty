# ALT lifecycle operations

## 1. Preflight before a create or extension

Collect and review these facts before an authority is asked to sign:

- Cluster and RPC endpoint, including the endpoint used by production clients.
- Current table address, owner, authority, deactivation state, and full address
  list fetched directly from RPC.
- A manifest diff with address provenance and table capacity remaining.
- Exact signer/payer identities kept outside the table.
- A client compatibility plan for wallets and RPC consumers that do not support
  v0 transactions.
- A canary transaction that uses the intended addresses, its expected result,
  and a fallback path.

Run the offline check first:

```bash
node scripts/validate-alt-manifest.mjs --strict alt-manifest.json
```

Then compare the manifest with the on-chain table; the local validator cannot
verify authority, ownership, slot, or deployed addresses.

## 2. Create deliberately

The lookup-table program derives a table address from a recent slot, the
authority, and a bump. Capture the chosen recent slot and the creation
signature. Do not reuse a stale proposed transaction after long approval or
signing delays.

Creation can use a legacy or v0 transaction. Using the stored addresses later
requires a v0 transaction.

For a mainnet table, capture:

```text
table address
cluster and RPC URL
creation signature and slot
expected authority and verified authority
address manifest commit SHA
rent paid
rollback owner and escalation channel
```

## 3. Extend without a same-slot race

The program records `last_extended_slot`; addresses added in that slot are not
available for lookup in the current bank. Therefore:

1. Send the extension transaction with a reviewed address chunk.
2. Confirm it at the agreed commitment level and record the extension slot.
3. Wait for a later slot.
4. Re-fetch the table from the production RPC.
5. Compile the **exact** v0 transaction with the fetched table account.
6. Simulate it and verify loaded addresses, account metas, and logs.
7. Send a low-risk canary before enabling the path for users.

Do not hardcode a sleep duration as the activation proof. The proof is a
freshly fetched table plus a successful simulation in a later slot.

## 4. Extension batching

An ALT can hold at most 256 addresses. The transaction packet has its own byte
limit, so extension size must be measured rather than guessed. Use small,
reviewable chunks and preserve a manifest snapshot per extension. For a new
table, leave capacity for expected stable additions instead of filling it with
volatile route addresses.

An extension is append-only. You cannot remove or reorder an individual entry.
For a bad or obsolete address, create a replacement table and migrate.

## 5. Freeze only after the retirement decision

Freezing makes the ALT immutable by clearing its authority. That makes it a
strong integrity control for a mature table, but it also means you cannot later
extend, deactivate, or close it. Make the rent-retention tradeoff explicit in
the approval record.

## 6. Roll out and rollback

Ship an ALT-backed path behind a capability gate:

```text
known v0-capable wallet/RPC + healthy ALT fetch → v0 + intended table version
otherwise                                      → existing legacy/v0 fallback
```

Record the selected path and table address in telemetry. On elevated compile,
simulation, signature, or landing errors, stop new ALT traffic first; retain
the prior path while investigating. Do not alter the table as an immediate
reaction unless the authority process has independently verified the cause.

## 7. Deactivate and close

Retirement is a two-stage process:

1. Remove the table from every supported client path; keep the fallback alive
   long enough to cover queued work and client update lag.
2. The authority submits `DeactivateLookupTable` and records the slot.
3. Wait until that slot is no longer present in the `SlotHashes` sysvar. This
   is the real cooldown condition; do not promise a fixed number of slots.
4. Re-fetch state, verify the table is fully deactivated, and have the
   authority submit `CloseLookupTable` to a separately verified recipient.
5. Record closure signature, recipient, recovered lamports, and the migration
   completion evidence.

The program will reject early closure. A frozen table has no authority and
cannot enter this process.
