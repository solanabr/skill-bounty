# /audit-alt

Perform a read-only, evidence-based review of an existing Solana Address Lookup
Table and its proposed manifest diff.

## Required inputs

- Cluster, RPC endpoint, and table address.
- Manifest or proposed change diff.
- Intended client/repository release that consumes the table.
- Public authority/change-control details.

## Audit checks

1. Fetch and identify the table owner, authority/frozen state, deactivation
   status, address count, last extension slot, and capacity.
2. Compare chain addresses with the manifest; report missing, extra, duplicate,
   and unprovenanced addresses.
3. Check mode/authority/change-control consistency.
4. Identify signer/static-key violations in the consuming v0 message design.
5. Evaluate client, RPC, and decoder support for v0 messages.
6. Provide a canary and rollback recommendation, not a write command.

## Output format

```text
Verdict: ready / needs changes / blocked
Facts observed:
Manifest differences:
Risks:
Required evidence before approval:
Recommended owner actions:
```
