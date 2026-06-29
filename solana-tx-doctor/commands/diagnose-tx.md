---
description: >-
  Diagnose a failing Solana transaction from a signature, a base64-encoded
  transaction, or an error string — reproduce via simulation, read logs, decode
  the error, match a known failure, and return a structured report with a fix.
argument-hint: <signature | base64-tx | error-string>
---

# /diagnose-tx

Run the `solana-tx-doctor` workflow (**reproduce → simulate → decode → fix →
land**) on the argument `$ARGUMENTS`. Never send a transaction on mainnet to
debug — simulate first.

## Steps

1. **Classify the input.** Detect whether `$ARGUMENTS` is a base58 signature,
   a base64 transaction, or an error string/hex code. If it's just an error
   code, skip to step 4 and request a signature/tx if logs are needed.
2. **Fetch or simulate.**
   - Signature → `getTransaction(sig, { maxSupportedTransactionVersion: 0 })`.
   - Base64 tx → `simulateTransaction` with `sigVerify: false` and
     `replaceRecentBlockhash: true` (logs only; spends nothing).
   - → `simulate-and-logs.md`
3. **Extract the logs** and the result. Capture `logMessages`, `err`,
   `unitsConsumed`, and any `returnData`.
4. **Identify the failing instruction + program.** Locate the last
   `Program <id> failed` line and the instruction index that invoked it; resolve
   the program name/IDL if known. → `simulate-and-logs.md`
5. **Decode the error.** Translate the runtime / Anchor / SPL Token / custom
   code (Anchor custom starts at `6000` / `0x1770`) to a human cause; fetch the
   IDL or source for unknown custom codes. → `diagnose-errors.md`
6. **Match a known failure** for a symptom → cause → fix lookup.
   → `common-failures.md`
7. **If it simulates clean but won't land**, route to fees/compute/blockhash.
   → `landing-transactions.md`
8. **Run the pre-flight checklist** before recommending any resend.
   → `preflight-checklist.md`
9. **Output the structured report** below with a recommended fix.

## Output format

```
Tx Doctor — Diagnosis
=====================
Input:               <signature | base64 | error string>
Status:              FAILED (simulated) | DROPPED | NOT-LANDED
Failing instruction: #<index> → <program id> (<program name>)
Decoded error:       <raw code/msg> → <human cause>
Root cause:          <account / data / compute / fees / blockhash>

Key logs:
  <last Program log: lines and the "Program ... failed" line>

Fix:
  <smallest concrete change — code/CLI snippet>

Verify:
  <the simulation/check that confirms the fix before sending>
```

Keep it tight, cite the helper file used for each conclusion, and prefer fixing
the root cause over blindly bumping priority fees.
