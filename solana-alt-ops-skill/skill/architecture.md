# ALT architecture and decision record

## When an ALT earns its complexity

Use an ALT only when the same non-signer addresses recur across v0 transactions
and compressing them materially improves the path. Typical candidates are
stable routing accounts, protocol program accounts, oracle accounts, pool
accounts, and long-lived configuration accounts.

Do not use an ALT merely because a transaction feels complicated. Start with
this decision tree:

```text
Can a legacy transaction fit with required instructions, signatures, and data?
  ├─ yes → Use legacy unless a verified product requirement needs v0.
  └─ no
     Can a v0 message fit without a lookup table?
       ├─ yes → Use v0 without an ALT; avoid deployed table lifecycle.
       └─ no
          Are most excess accounts stable, repeated, non-signers, and governed?
            ├─ yes → Plan an ALT-backed v0 path.
            └─ no  → Split/batch the operation, redesign the instruction set,
                     or use a different product flow.
```

An ALT does not solve high compute, account contention, stale blockhashes,
wallet capability gaps, excessive instruction data, or invalid account metas.

## The non-signer invariant

Loaded ALT addresses cannot sign. Keep the payer, every signer, and every
account whose signature semantics matter in the static message keys. Compile
the exact message and inspect its signer set before presenting it to a wallet.

## Treat an ALT as a versioned dependency

Name tables by scope and version, not by a vague project name:

```text
swap-route-core-v1
swap-route-core-v2
```

Prefer a new immutable table over quietly mutating a widely consumed one when a
change affects routing, permissions, or client assumptions. A table version
should be discoverable in telemetry and in the application's release record.

## Manifest contract

Keep a public, non-secret plan alongside the client code. The bundled validator
expects this shape:

```json
{
  "schemaVersion": 1,
  "cluster": "devnet",
  "tables": [
    {
      "name": "swap-route-core-v1",
      "mode": "mutable",
      "authority": "<base58 public key>",
      "changeControl": "squads-v4 proposal",
      "purpose": "Stable non-signer accounts used by the route compiler.",
      "reviewedAt": "2026-07-10",
      "reviewedBy": "protocol-ops",
      "addresses": ["<base58 public key>"],
      "staticAddresses": ["<payer or signer public key>"]
    }
  ]
}
```

The manifest is a review artifact, not a source of truth for chain state. A
deployment record should add the actual table address, creation signature,
table account snapshot, slot, authority verification, and an exact source hash.

## Authority choices

| Mode | Use when | Consequence |
| --- | --- | --- |
| Mutable, single key | Short-lived devnet experiment | Fast but weak operational control. Never default on mainnet. |
| Mutable, multisig/governance | A table legitimately changes over time | Every extension is a reviewed governance action. |
| Frozen | Stable, fully reviewed address set | No future modification. It also removes the ability to deactivate or close the table. |
| Versioned replacement | A mature table needs a material change | Safest production default: introduce v2, migrate clients, then retire v1. |

Record the actual authority public key and the control process. “The team owns
it” is not an auditable answer.

## Address provenance

For each address, record one of: program ID, official protocol registry entry,
PDA derivation with seeds and program ID, config account fetched from a known
registry, or a reviewed deployment address. Do not copy accounts from an
untrusted route response into a mutable mainnet table.

An ALT stores only addresses, not labels or intent. The manifest supplies the
human meaning that the chain account lacks.
