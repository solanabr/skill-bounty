# Orca Whirlpools Reference

Use this when the user is working with Orca concentrated liquidity positions.

## What To Check

- Pool address and token pair.
- Position NFT or owner wallet.
- Lower and upper tick or price range.
- Current pool price.
- Whether current price is inside the position range.
- Unclaimed fees and rewards.
- Current token composition.

## Workflow

1. Confirm whether the position is in range.
2. If the user provides an Orca Position account address and permits current read-only RPC, run `skill/scripts/orca_live_position_review.py` to fetch and decode the Position plus linked Whirlpool.
3. If saved account data is available instead, decode the Position account with `skill/scripts/orca_position_decode.py`.
4. If the linked Whirlpool account data is available, decode it with `skill/scripts/orca_whirlpool_decode.py` and run `skill/scripts/orca_real_account_proof.py` to verify Position -> Whirlpool linkage and current tick/range status.
5. If in range, estimate how close current price or current tick is to lower and upper bounds.
6. If out of range, identify which token the position is mostly concentrated into.
7. Compare unclaimed fees/rewards with estimated IL and transaction/rebalance cost.
8. Offer options:
   - hold range;
   - widen range;
   - narrow range around current price;
   - harvest fees only;
   - exit or migrate liquidity.

## Notes

- Do not assume the position is earning fees if current price is outside range.
- Do not treat a narrow range as universally better; narrow ranges require more monitoring and rebalance discipline.
- If user asks for live values, require current on-chain data or protocol/API data.
- `REAL_ACCOUNT_PROOF.md` shows a saved real mainnet Orca Position account linked to its Whirlpool, with current tick one tick below the upper range boundary.
- Orca docs frame full-range positions as a more passive approach than concentrated ranges; use that distinction when matching user monitoring capacity.
