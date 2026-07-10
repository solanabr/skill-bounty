# Demonstration: a safe ALT rollout plan

This is an offline, fictional example. It deliberately does not create a
table, connect a wallet, submit a transaction, or claim that a transaction
landed on any cluster.

## Scenario

`RoutePilot` has a swap route that intermittently exceeds its legacy message
budget. The route reuses three stable, non-signer program accounts, while the
payer and user signer vary per request.

## 1. Make the decision

The operator collects an oversized legacy transaction, measures it, and
confirms that a v0 message without a lookup table still cannot carry the
repeated route accounts. The candidate accounts are stable and have recorded
provenance. The result is **v0 with an ALT**, not “put every account in a
table.”

```text
Static: payer, user signer, user token accounts, dynamic route accounts
ALT:    fixed program IDs / fixed route accounts only
Fallback: existing legacy route subset for clients without v0 support
```

## 2. Validate the proposed manifest

```bash
$ node scripts/validate-alt-manifest.mjs --strict fixtures/valid-manifest.json
Valid ALT manifest: 1 table(s), 0 warning(s).
```

The manifest identifies a mutable table, its public authority, the multisig
review process, the stable address set, and the static address set. It is only a
review artifact; the operator must still fetch the real deployed table.

## 3. Required evidence before a signer acts

```text
1. On-chain table owner and authority match the approved manifest.
2. Table has remaining capacity and is not deactivating.
3. Extension transaction contains only the reviewed incremental addresses.
4. After confirmation, a later slot has passed.
5. Fresh RPC fetch returns the expected address list.
6. Exact v0 route compiles, has the expected static signer map, and simulates.
7. A devnet or low-risk canary succeeds before wider rollout.
```

## 4. Rollout gate

```text
if wallet_v0_capable && table_fresh && v0_simulation_ok:
    select ALT-backed v0 route
else:
    select existing tested fallback
```

The application emits the table version and selected path. If ALT-only compile,
simulation, or signing failures rise, the feature flag disables new ALT traffic
without trying to mutate the table during the incident.

## 5. Retire later

When a replacement table is live and no clients select the old version, the
authorized operator deactivates the old table, waits until its deactivation slot
is absent from `SlotHashes`, verifies that state, and closes it to a separately
verified recipient. This never applies to a frozen table, because freezing
removes the authority needed for deactivation and closure.
