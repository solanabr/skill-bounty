# ALT security and integrity review

## Threat model

An ALT changes how a v0 message resolves account keys. The important risks are
not secret-key custody inside the table—ALTs hold public keys—but integrity,
authority, and change control:

1. **Manifest poisoning:** an unreviewed address is appended and later used by
   a route compiler.
2. **Authority drift:** the recorded authority differs from the actual on-chain
   authority, or a supposedly immutable table is still mutable.
3. **Environment mix-up:** a devnet table address or cached response is used in
   a mainnet flow.
4. **Semantic drift:** a client selects a different table version than the
   instructions and account metas were designed for.
5. **Silent compatibility loss:** unsupported wallets, indexers, or support
   tooling receive v0 traffic without a fallback.

## Review every mutable change

For each proposed extension, require:

- A manifest diff with every address and its provenance.
- A trusted on-chain snapshot of the current table and authority.
- The exact incremental addresses, capacity before/after, and expected slot.
- A review of the v0 transaction that will consume the table.
- A named authority process—ideally a multisig proposal—rather than an
  ambiguous team wallet.
- Canary criteria, monitoring window, and rollback path.

Do not approve an extension that says only “add the latest route accounts.”
Volatile, user-controlled, or opaque aggregator outputs belong in the normal
transaction account list unless their provenance and lifecycle are explicitly
managed.

## Freeze decision checklist

Freeze only if all answers are yes:

- Is every address stable and independently reviewed?
- Is there no credible future extension need?
- Is permanently retaining the table's rent acceptable?
- Have all clients been tested against the immutable address set?
- Has the governance record acknowledged that freeze removes authority and
  therefore prevents extension, deactivation, and closure?

If any answer is no, keep the table mutable behind an auditable authority, or
publish a new version when the address set changes.

## Safe public artifacts

Safe to publish: table addresses, public authority addresses, manifest diffs,
program IDs, PDAs, transaction signatures, slots, non-secret simulation logs,
and public RPC URLs.

Never publish: seed phrases, private keys, raw signing requests with secrets,
API credentials, confidential user account lists, or unremediated vulnerability
details. Redact before attaching logs to a PR or bounty submission.

## Read-only audit output

An ALT audit should report facts—not unsupported assurances:

```text
cluster and RPC endpoint
table address and program owner
current authority or frozen status
deactivation status
address count and remaining capacity
manifest-vs-chain differences
last extension slot and current observed slot
consumer repositories / release versions
v0-capability and fallback status
open risks and recommended next owner action
```
