---
name: solana-alt-ops
description: Design, operate, audit, and retire Solana Address Lookup Tables (ALTs) safely. Use for v0 transaction sizing, ALT manifests, authority design, table lifecycle, v0 compatibility, production rollout, deactivation, closure, and ALT-related transaction failures.
user-invocable: true
---

# Solana ALT Operations

Use this skill when a Solana application needs more accounts than its current
transaction path can carry comfortably, or when an existing Address Lookup
Table needs to be changed, audited, or retired.

An ALT is on-chain infrastructure. It compresses account references in a v0
message; it does not make a transaction exempt from packet size, compute,
account-lock, signer, program, or client-compatibility constraints.

## Safety boundary

- Treat every mainnet table change as a governance action. Do not sign, submit,
  freeze, deactivate, or close anything without the user naming the cluster,
  table, authority process, and intended recipient for reclaimed rent.
- Never ask for or handle a seed phrase, private key, raw secret, or wallet
  export. An authorized wallet or multisig must review the final transaction.
- Do not use an ALT as a reason to skip simulation or to retry a failed user
  transaction blindly.
- State uncertainty plainly. Fetch the deployed table and current RPC behavior;
  do not infer either from a stale manifest.

## Fast routing

| User intent | Read next |
| --- | --- |
| Decide whether to use an ALT | [architecture.md](architecture.md) |
| Plan a new table or extension | [operations.md](operations.md) |
| Compile or debug a v0 transaction | [transaction-composition.md](transaction-composition.md) |
| Review authority and address provenance | [security.md](security.md) |
| Build test evidence or roll out safely | [testing.md](testing.md) |
| Investigate failures or watch production health | [observability.md](observability.md) |

## Default operating procedure

1. **Classify the failure.** Gather the exact serialized size, instruction
   account set, signer set, wallet capability, RPC endpoint, and simulation
   result. Do not assume an ALT is the correct fix.
2. **Choose the least complex path.** Prefer legacy when it fits and users need
   broad compatibility. Prefer v0 without an ALT when v0 features are needed
   but address compression is not. Add an ALT only for a stable, repeated,
   non-signer address set.
3. **Make the dependency explicit.** Create a reviewed manifest with purpose,
   cluster, table version, address provenance, authority, change-control owner,
   and rollback/fallback path. Validate it locally before proposing a change.
4. **Separate lifecycle actions.** Create or extend in one transaction, wait at
   least one later slot, fetch the table again, compile the exact v0 message,
   simulate it, then canary it. Never rely on an address extended in the same
   bank slot.
5. **Roll out reversibly.** Gate by client capability, preserve the prior path,
   record the table version used per transaction, and only increase traffic
   after successful canary evidence.
6. **Retire deliberately.** Migrate clients away first. A table can be closed
   only after deactivation ages out of `SlotHashes`; a frozen table has no
   authority and cannot be deactivated or closed.

## Deliverable contract

For a plan or review, produce:

1. A decision record: legacy, v0-without-ALT, or v0-with-ALT—and why.
2. A table manifest or a read-only diff, with address provenance and ownership.
3. Exact verification commands or code paths, plus expected evidence.
4. A canary, rollback, and user-impact plan.
5. An explicit list of actions the authorized operator must perform themselves.

For a diagnosis, produce a timeline of fetched table state, slot, compiled
message version, simulation logs, wallet/RPC behavior, and a minimally risky
next action. Do not call an issue an ALT problem without that evidence.
