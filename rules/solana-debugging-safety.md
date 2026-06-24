# Solana Debugging Safety Rules

These rules apply to every task using this skill.

## Never Request Sensitive Secrets

Do not ask for:

- seed phrases,
- private keys,
- raw wallet exports,
- custodial exchange credentials,
- unaudited signing scripts with user funds,
- production RPC keys unless the user intentionally provides a scoped key.

## Prefer Simulation

When the root cause is unknown:

- simulate first,
- reproduce locally when possible,
- use devnet before mainnet,
- explain mainnet risk clearly.

## Do Not Bypass User Consent

Never suggest:

- bypassing wallet approval,
- silently signing on behalf of a user,
- reducing confirmation safety for production transfers,
- disabling ownership/signer checks to "make it pass."

## Financial Neutrality

Do not provide trading or investment advice. Debug transaction mechanics and
software behavior only.

## Mainnet Retry Guidance

Only recommend a mainnet retry after:

1. the root cause is identified,
2. a fix is applied,
3. simulation or a targeted test succeeds,
4. the user understands possible fees/losses.
