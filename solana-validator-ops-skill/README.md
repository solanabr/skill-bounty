# solana-validator-ops-skill

**Validator & stake-pool ops skill for Solana AI Kit.**

Fills the gap no other skill in the kit covers — zero competition in current PRs.

## Skill repo (full code + 44 tests)

https://github.com/atharv404/solana-validator-ops-skill

## Problems solved

- `getStakeActivation` removed from JSON RPC — reimplemented client-side with full warmup/cooldown math
- Credit-delta delinquency detection catches validator failures 1–2 epochs before the on-chain flag trips
- Stake merge MergeKind pre-check prevents wasted compute budget on failed on-chain merges
- Commission-change detection (snapshot-based — no on-chain event exists for this)

## Test results

44 unit tests, zero npm dependencies. `npm test` runs instantly on Node ≥ 18.

## Install

```bash
git clone https://github.com/atharv404/solana-validator-ops-skill
npm test
```
