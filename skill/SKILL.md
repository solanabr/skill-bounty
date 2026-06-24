---
name: solana-transaction-debugger
description: Diagnose failed Solana transactions, Anchor errors, RPC simulation failures, compute budget issues, account constraint problems, token account mismatches, priority-fee failures, and client/IDL drift. Use when a user provides a signature, explorer link, logs, simulation output, Anchor error, failing test, or transaction-building code and wants a root cause plus concrete fix.
---

# Solana Transaction Debugger

Use this skill when debugging Solana transaction failures or flaky transaction
submission. The goal is to move from noisy symptoms to a specific failing
instruction, account, constraint, CPI, or client mismatch, then produce a
minimal fix and verification plan.

## Required Workflow

1. **Collect evidence first.**
   Open [evidence-checklist.md](evidence-checklist.md) and identify which facts
   are present or missing. Do not guess from the final error string alone.

2. **Classify the failure.**
   Use the fastest matching route:

   - Anchor `custom program error`, `Constraint*`, `AnchorError`, or `Error Code`
     -> [anchor-errors.md](anchor-errors.md)
   - `Program log`, `InstructionError`, CPI failure, account index confusion
     -> [transaction-logs.md](transaction-logs.md)
   - `ComputeBudgetExceeded`, truncated logs, CU exhaustion, priority fee or
     blockhash symptoms -> [compute-and-fees.md](compute-and-fees.md)
   - SPL Token, Token-2022, ATA, mint, owner, delegate, decimals, or authority
     issues -> [token-accounts.md](token-accounts.md)
   - Native Rust program without Anchor -> [native-programs.md](native-programs.md)
   - Client compiles but transaction fails after IDL/program changes ->
     [idl-and-client-mismatch.md](idl-and-client-mismatch.md)

3. **Explain the root cause.**
   State the exact failing instruction and why it failed. Include the account,
   seed, signer, owner, mint, or program ID involved when known.

4. **Patch minimally.**
   Change the smallest surface that fixes the root cause. Keep unrelated
   refactors out of the patch.

5. **Verify by simulation before mainnet.**
   Prefer local tests, `simulateTransaction`, `anchor test`, or devnet
   reproduction before recommending a real transaction retry.

## Output Format

Use this shape for user-facing answers:

```markdown
Root cause:
[one or two precise sentences]

Evidence:
- [log/error/account fact]
- [source/IDL/client fact]

Fix:
- [minimal code/config/action]

Verification:
- [test or simulation command]
- [expected result]
```

For code changes, include exact files and focused tests. For support/debugging
answers, include a plain-language explanation and next action.

## Safety Rules

Always follow [../rules/solana-debugging-safety.md](../rules/solana-debugging-safety.md).
Never ask for private keys, seed phrases, raw wallet exports, or custodial
credentials. Never suggest bypassing wallet approvals. Never recommend repeated
mainnet retries while the root cause is unknown.

## Common Evidence Shortcuts

- A signature alone is not always enough; fetch logs and transaction metadata.
- Explorer UI summaries may hide the failing CPI; inspect raw logs.
- `custom program error: 0xNNNN` is not the root cause until mapped to IDL or
  source.
- `AccountNotInitialized` may mean the wrong address, wrong token program, or
  missing ATA creation.
- `Blockhash not found` and `TransactionExpiredBlockheightExceededError` are
  transport/submit timing issues, not program logic failures.

## Related Agents And Commands

- [../agents/solana-tx-debugger.md](../agents/solana-tx-debugger.md)
- [../agents/anchor-error-analyst.md](../agents/anchor-error-analyst.md)
- [../agents/rpc-transaction-investigator.md](../agents/rpc-transaction-investigator.md)
- [../commands/diagnose-transaction.md](../commands/diagnose-transaction.md)
- [../commands/triage-anchor-error.md](../commands/triage-anchor-error.md)
