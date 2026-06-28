# Simulation And Logs

Use simulation as the first evidence source for a Solana transaction plan, but do not treat it as a guarantee.

## What To Check

- The simulation was run against the intended cluster.
- The simulation error field is `null`.
- Logs were reviewed for program errors, panics, custom error codes, missing accounts, and compute exhaustion.
- Expected account diffs are documented, especially token balances, lamport changes, owner changes, and created accounts.
- The transaction does not rely on a stale recent blockhash.
- The transaction was simulated after final instruction ordering, compute budget settings, and lookup tables were applied.

## Common Failure Patterns

- Simulation was run before adding compute budget or priority fee instructions.
- The plan only reports "simulation succeeded" without logs or account diffs.
- Associated token accounts are assumed to exist but are not created in the transaction.
- Address lookup tables are present locally but not activated or available on the target cluster.
- A devnet simulation is used as evidence for a mainnet transaction without mainnet account-state review.

## Agent Output

Summarize the simulation evidence in one paragraph and list any missing artifacts. If no simulation was performed, mark the transaction `Not ready` unless the user explicitly frames the work as early planning.
