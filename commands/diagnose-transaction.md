# Diagnose Transaction

Use this command when the user provides a failed Solana transaction signature,
explorer link, logs, or simulation output.

## Steps

1. Read `skill/SKILL.md`.
2. Read `skill/evidence-checklist.md`.
3. Extract:
   - cluster
   - signature or simulation source
   - failing instruction index
   - program logs
   - custom error code/name
   - compute units
4. Route to the relevant focused file:
   - Anchor -> `skill/anchor-errors.md`
   - logs/CPI -> `skill/transaction-logs.md`
   - compute/fee -> `skill/compute-and-fees.md`
   - token -> `skill/token-accounts.md`
5. Produce root cause, evidence, fix, and verification.

## Output Template

```markdown
Root cause:

Evidence:
-

Fix:
-

Verification:
-
```

## Do Not

- Ask for private keys or seed phrases.
- Recommend mainnet retries before simulation.
- Treat explorer summaries as the only evidence.
