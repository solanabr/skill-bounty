# Mainnet Execution Readiness

Execution readiness turns simulation evidence into a safe go/no-go decision.

## Compute And Fees

- Compare compute unit limit against simulation units consumed.
- Include a buffer for account contention and instruction path variance.
- Confirm priority fee is intentional and appropriate for the urgency.
- Flag missing compute budget data for complex swaps, liquidity operations, NFT mints, governance actions, and multi-program transactions.

## Slippage And Price Movement

- Require explicit slippage or minimum-output controls for swaps and liquidity operations.
- Define abort conditions before signing.
- Avoid retrying blindly after price movement, account-state changes, or a failed simulation.

## Timing And Retry

- Recent blockhash lifetime is short. Confirm freshness close to signing.
- Define retry windows and when to rebuild the transaction.
- Document who decides whether to retry, abort, or re-simulate.

## Agent Output

End with a concise execution checklist: simulate, review logs, confirm signers, confirm account diffs, confirm compute/fee/slippage, confirm blockhash freshness, then sign using the user's wallet flow.
