# Evidence Checklist

Use this file before diagnosing any failure. The fastest correct answer usually
comes from assembling a small evidence bundle instead of reading all code.

## Minimum Useful Inputs

Ask for or collect these when available:

- Transaction signature or explorer URL.
- Cluster: localnet, devnet, testnet, mainnet-beta, custom RPC.
- Full simulation or execution logs.
- Final RPC error object, including `InstructionError`.
- Program ID and deployed program version or commit.
- IDL version used by the client.
- Transaction builder code.
- Accounts passed to the failing instruction.
- Relevant Anchor account structs or native account deserializers.
- Test fixture setup.

## Evidence To Extract

From transaction metadata:

- Failing instruction index.
- Inner instruction/CPI that failed.
- Error type and custom code.
- Program logs around the failure.
- Compute units consumed before failure.
- Account keys and writable/signing flags.
- Loaded address table entries if v0 transaction.

From code:

- Expected seeds and bump.
- Expected owner/program IDs.
- Account type and discriminator.
- Token program: SPL Token vs Token-2022.
- Associated token account derivation.
- Signer authority and delegate relationship.
- Client IDL and generated account names.

## Triage Questions

1. Does the failure happen before the target program is invoked?
2. Does the target program log an Anchor error or native error?
3. Is the failing account initialized and owned by the expected program?
4. Are client-provided PDAs derived from the same seeds as the program?
5. Are the token mint, token account owner, and token program consistent?
6. Does a local simulation reproduce the same logs?
7. Did the program or IDL change without regenerating the client?

## Missing Evidence Response

When evidence is incomplete, avoid stalling. Give a best-effort hypothesis and
ask for the one or two highest-value missing artifacts:

```text
I can narrow this down, but I need either the full program logs or the simulation
error object with the failing instruction index. The final "custom program
error" string alone is not enough to distinguish a seed mismatch from an owner
or token account mismatch.
```
