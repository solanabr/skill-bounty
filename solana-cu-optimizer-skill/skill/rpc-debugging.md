# Debugging Live Transactions (RPC)

When a user provides a transaction signature that failed on devnet or mainnet-beta with `ExceededMaxComputeUnits` or `ComputeBudgetExceeded`, you need to fetch the real logs to see exactly what blew the budget.

## The Workflow

1. **Fetch the Logs:** Run the provided zero-dependency fetch script:
   ```bash
   node tools/fetch-tx-logs/fetch-cu.mjs <tx-signature>
   ```
2. **Read the Output:** The script will filter for logs containing "compute". You will see output like:
   ```
   Program log: Instruction: Initialize
   Program 11111111111111111111111111111111 invoke [1]
   Program 11111111111111111111111111111111 consumed 12345 of 200000 compute units
   ```
3. **Attribute the Cost:** Use `interpreting.md` to map the logs to the offending instruction. Which program invocation consumed the most? 
4. **Reproduce Locally:** Once you know the offending instruction, run a local Mollusk benchmark on that specific path to replicate the high cost and begin optimization (`/optimize-cu`).

## Notes
- If the RPC is rate-limited, advise the user to run the script with their own Helius or QuickNode RPC:
  `SOLANA_RPC_URL=https://... node tools/fetch-tx-logs/fetch-cu.mjs <tx-signature>`
