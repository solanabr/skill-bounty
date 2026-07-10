# Solana ALT Operations Skill

Production operating guidance for Solana Address Lookup Tables (ALTs): deciding
when they are justified, creating and extending them safely, composing v0
transactions, and retiring tables without breaking users.

This is deliberately not a generic transaction tutorial. It is a runbook for
the awkward lifecycle problems that surface after an ALT becomes production
infrastructure: authority ownership, same-slot activation, compatibility,
rollbacks, observability, deactivation, and rent recovery.

## Why this skill exists

An ALT can replace repeated 32-byte account keys in a v0 transaction with
one-byte indices. That makes complex routes and batched flows possible, but it
also creates deployed state with its own authority and lifecycle. A careless
table change can turn otherwise valid transactions into opaque client failures.

This skill helps an agent produce an evidence-backed plan before it touches a
table. It treats ALTs as versioned dependencies rather than a bag of public
keys.

## What it covers

- A decision gate for legacy, v0-without-ALT, and v0-with-ALT transactions.
- Immutable address manifests, ownership and change-control design.
- Safe create, extend, activation, fetch, compile, simulate, and rollout flow.
- v0 transaction composition with explicit fallback behavior.
- Security review for mutable authorities, poisoned manifests, and stale RPC
  responses.
- Metrics, alert thresholds, incident triage, deactivation, and closure.
- A dependency-free manifest validator with fixture-backed tests.

## Install

Review the repository before installing. The installer never overwrites an
existing skill.

```bash
git clone https://github.com/anantgar/solana-alt-ops-skill
cd solana-alt-ops-skill
./install.sh             # ~/.claude/skills/solana-alt-ops
./install.sh --project   # ./.claude/skills/solana-alt-ops
```

For other agent runtimes, copy the `skill/` directory into that runtime's
skills folder.

## Use it for

```text
"Our Jupiter route now exceeds the legacy transaction size. Decide whether an
ALT is appropriate and create a safe rollout plan."

"Review this ALT manifest before our multisig extends the production table."

"A v0 transaction started failing after an ALT extension. Triage it without
asking users to re-sign blindly."

"We need to deprecate an ALT and recover its rent without breaking queued
transactions."
```

## Validate an ALT manifest

The validator catches inexpensive mistakes before a proposal reaches a signer:
invalid public keys, duplicates, capacity overflows, unsafe mode/authority
combinations, and missing operational ownership metadata.

```bash
npm test
node scripts/validate-alt-manifest.mjs fixtures/valid-manifest.json
node scripts/validate-alt-manifest.mjs --strict fixtures/valid-manifest.json
```

The validator is intentionally offline. It verifies a plan, not chain state.
Before any mainnet action, independently fetch the table account from a trusted
RPC and have the designated authority review the exact transaction bytes.

## Repository layout

```text
skill/
  SKILL.md                    Entry point and routing table
  architecture.md             Decision, manifest, and ownership design
  operations.md               Create/extend/rollout/retire runbook
  transaction-composition.md  v0 construction and client compatibility
  security.md                 Authority, integrity, and signing controls
  testing.md                  Local, devnet, and production verification
  observability.md            Metrics and incident triage
commands/
  plan-alt.md                 Discovery-to-rollout command contract
  audit-alt.md                Read-only review command contract
scripts/
  validate-alt-manifest.mjs   Offline manifest validator
fixtures/                     Good and intentionally broken examples
tests/                        Node test coverage for the validator
```

## Non-negotiable safety rules

1. Never put a signer in an ALT. Loaded addresses cannot sign a v0 message.
2. Do not use addresses added in the current slot; fetch the table again after
   the next slot and simulate the exact v0 message first.
3. Do not silently switch an existing transaction path from legacy to v0.
   Roll out behind a capability and error-rate gate.
4. A frozen table has no authority. It cannot later be extended, deactivated,
   or closed to reclaim rent. Freeze only deliberately.
5. Do not promise a fixed deactivation duration. Closure becomes possible only
   once the deactivation slot ages out of the `SlotHashes` sysvar.
6. Never include private keys, seed phrases, raw signing payloads, or API keys
   in a manifest, issue, PR, or agent transcript.

## Sources

- [Solana: Address Lookup Tables](https://solana.com/developers/guides/advanced/lookup-tables)
- [Solana: Versioned Transactions](https://solana.com/docs/core/transactions/versioned-transactions)
- [Solana: RPC JSON structures](https://solana.com/docs/rpc/json-structures)
- [Official Address Lookup Table program](https://github.com/solana-program/address-lookup-table)

## License

[MIT](LICENSE)
