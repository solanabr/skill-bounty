# ALT observability and incident response

## Minimum metrics

Tag all relevant metrics with `cluster`, `transaction_version`, `alt_path`, and
`alt_table_version` (or address). Track:

- Compile success/failure, categorized by table fetch, table resolution, and
  message-size failure.
- Simulation success/failure and top log/error class.
- Wallet signing failure rate by wallet/version.
- Send, processed, confirmed, and finalized rates and latency.
- Fallback selection rate.
- RPC table-fetch latency and stale/missing response rate.
- Table address count/capacity and last extension/deactivation slot.
- Decoder/indexer unresolved-loaded-address rate.

Avoid logging sensitive user payloads. Public keys and transaction signatures
may still be personal or commercially sensitive in context; apply the product's
logging policy.

## Alert conditions

Alert on a material difference between an ALT path and its baseline fallback:

```text
compile failures increase after a table version rollout
simulation or wallet signing failures increase for v0 only
table fetch becomes missing/stale on one production RPC
loaded-address decoding begins to fail in support/indexing systems
unexpected extension/deactivation or authority change is observed
```

Use a deployment-time baseline, not a universal threshold. Traffic patterns and
program behavior differ across applications.

## Incident playbook

1. **Contain:** stop new traffic to the affected ALT path with the feature gate.
   Do not mutate the table under pressure.
2. **Preserve evidence:** capture application release, manifest commit, table
   snapshot, RPC endpoint, slot, exact compiled message, simulation logs, and
   representative transaction signatures.
3. **Classify:** missing/stale table, same-slot extension, malformed compiler
   use, unsupported wallet/RPC, wrong cluster, or unrelated instruction error.
4. **Restore:** use the tested fallback path if it is safe for the user's
   action. Do not re-sign an altered transaction without informed user review.
5. **Remediate:** change code or publish a replacement table version through
   normal governance. Append-only tables are rarely the right emergency fix.
6. **Learn:** add a regression fixture and update the manifest/release record.

## Retirement monitoring

Before deactivation, confirm zero supported clients select the old table and
that queued/background jobs have migrated. Continue monitoring fallback and
old-table requests during the compatibility window. Only the authorized
operator should submit deactivation or closure transactions.
