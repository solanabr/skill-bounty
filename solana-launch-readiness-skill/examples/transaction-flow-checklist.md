# Transaction Flow Checklist

## Construction

- [ ] Transaction instructions are built from trusted, validated inputs.
- [ ] Program IDs match the selected cluster.
- [ ] Token mints, destination accounts, authorities, and owners are checked.
- [ ] Amounts use integer base units and avoid floating-point mistakes.
- [ ] Address lookup tables, priority fees, and compute budget instructions are intentional.

## Simulation And Preflight

- [ ] Simulation/preflight is used for fund-moving or state-changing flows.
- [ ] Simulation errors are surfaced in actionable language.
- [ ] Preflight commitment and confirmation commitment are intentional.
- [ ] Blockhash refresh/retry behavior is defined.
- [ ] The app handles expired blockhashes, dropped transactions, and RPC rate limits.

## Submission And Confirmation

- [ ] Duplicate submit protection exists.
- [ ] Confirmation criteria are explicit.
- [ ] UI distinguishes submitted, processed, confirmed, finalized, failed, and unknown states.
- [ ] Retry logic cannot double-spend, duplicate orders, or create repeated side effects.
- [ ] Transaction signatures are available to the user for explorer verification.

## Failure Recovery

- [ ] Wallet rejection is not treated as an app error.
- [ ] RPC timeouts have a safe retry path.
- [ ] Partial backend/API failure is recoverable.
- [ ] User can resume after reload if a transaction was submitted.
- [ ] Support/debug information does not expose secrets or private user data.
