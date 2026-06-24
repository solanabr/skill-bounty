# Transaction Logs

Solana logs are the primary source of truth. Use them to find where execution
actually failed.

## Log Reading Procedure

1. Find the last `Program ... invoke [depth]` before the error.
2. Pair it with the matching `Program ... failed:` line.
3. Check whether the failure happened in the target program or a CPI.
4. Read the logs immediately before the failure. Anchor and SPL Token usually
   log enough context.
5. Map `InstructionError(index, error)` to the outer instruction index.
6. If the failing call is a CPI, inspect the parent program code at that CPI.

## Common Patterns

### Custom Program Error

```text
Program log: AnchorError occurred. Error Code: ConstraintSeeds.
Program ... failed: custom program error: 0x7d6
```

Root cause is not `0x7d6`; it is the named Anchor error and the account/seed
context around it. Route to [anchor-errors.md](anchor-errors.md).

### CPI Token Failure

```text
Program Tokenkeg... invoke [2]
Program log: Error: owner does not match
Program Tokenkeg... failed: custom program error: 0x4
```

The parent instruction may be correct structurally, but the token authority,
delegate, ATA owner, or token program is wrong. Route to
[token-accounts.md](token-accounts.md).

### Compute Exhaustion

```text
Program consumed 200000 of 200000 compute units
Program failed to complete: exceeded maximum number of instructions allowed
```

Route to [compute-and-fees.md](compute-and-fees.md).

### Account Index Confusion

RPC may return:

```json
{"InstructionError":[2,{"Custom":6000}]}
```

Index `2` refers to the outer transaction instruction, not the program log depth.
Use the transaction message to identify instruction 2, then inspect inner logs.

## Fix Strategy

- Fix the account or instruction that the logs identify, not every suspicious
  file.
- If logs are truncated, reproduce with simulation and more compute budget.
- If a CPI fails, validate the CPI account metas and authority signer seeds.

## Verification

Recommended verification order:

1. Unit test for deterministic derivations.
2. Local validator integration test.
3. `simulateTransaction` with logs.
4. Devnet transaction if needed.
5. Mainnet retry only after simulation matches expected behavior.
