---
description: "Fetch and analyze the compute unit logs for a live transaction signature to debug ExceededMaxComputeUnits errors."
---

You are debugging a transaction that failed (or is suspected of being too expensive) on a live network.

## Step 1: Run the fetcher
Ask the user for the transaction signature if they haven't provided it. Then run:
```bash
node tools/fetch-tx-logs/fetch-cu.mjs <tx-signature>
```

*(If it fails due to rate limits, instruct the user to set `SOLANA_RPC_URL` in their environment).*

## Step 2: Attribute the cost
Analyze the "CU Logs" section of the output. 
Cross-reference the program logs with `skill/interpreting.md` to figure out exactly which instruction or CPI call blew the budget.

## Step 3: Propose a plan
Report to the user:
1. The total CU consumed.
2. The specific instruction or CPI that was most expensive.
3. Suggest running `/profile-cu` locally on that instruction, followed by `/optimize-cu` to apply patterns from `skill/patterns.md`.
