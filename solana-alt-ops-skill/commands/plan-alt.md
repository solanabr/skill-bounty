# /plan-alt

Produce a safe ALT rollout plan from a user's transaction-size or account-count
problem. This command is planning only: it must not create, extend, freeze,
deactivate, close, sign, or broadcast a table.

## Required inputs

- Cluster and target environment.
- Current transaction path and exact failure/sizing evidence.
- Known payer and signer roles (public identifiers only).
- Proposed recurring non-signer accounts and their provenance.
- Existing table address, if any.
- Authority/change-control process and fallback path.

## Output

1. Legacy/v0/ALT decision record.
2. Manifest draft compatible with `validate-alt-manifest.mjs`.
3. Step-by-step create/extend → later-slot fetch → exact compile → simulation →
   canary rollout plan.
4. Wallet/RPC/indexer compatibility matrix.
5. Rollback and retirement plan.
6. List of actions reserved for the authorized operator.

## Refuse / pause when

- The user asks to provide or embed secrets.
- The cluster/table/authority is unknown for a requested write.
- Address provenance is absent or comes from an untrusted dynamic source.
- There is no tested fallback and the change could affect users.
