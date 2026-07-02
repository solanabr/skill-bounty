# Airdrop Design

## Airdrop goals (pick 1–2, not all)

1. Decentralize token distribution
2. Reward early users / believers
3. Bootstrap liquidity providers
4. Drive protocol adoption post-launch
5. Create community ownership

## Anti-sybil framework (mandatory in 2026)

Sybil attacks destroyed the credibility of most 2022–2024 airdrops.
Always implement at least 3 of these filters:

| Filter | Description | Tool |
|---|---|---|
| Minimum activity threshold | e.g. > 5 txns, > $100 volume | On-chain query |
| Time-weighted activity | Activity before a snapshot cutoff only | Helius DAS |
| Cross-protocol presence | Must have used 2+ protocols | Custom logic |
| NFT / identity gate | Hold a specific NFT or ENS/SNS domain | Metaplex |
| Wallet age minimum | Wallet > 90 days old at snapshot | On-chain |
| Human verification | Proof of personhood (World ID, etc.) | External |
| Cluster detection | Remove wallets with same funder source | Nansen / custom |

## Sizing the airdrop

Airdrop Pool Size = Community Allocation × Airdrop %

Per-wallet cap = Airdrop Pool ÷ (Expected Recipients × 2)

**Never:** Uniform distribution (1 wallet = same amount regardless of activity)
**Always:** Tiered distribution based on engagement score

## Tiered distribution model

| Tier | Criteria | % of Pool | Example Tokens |
|---|---|---|---|
| Tier 1 (Power users) | Top 10% by activity score | 40% | 4,000 tokens |
| Tier 2 (Active users) | 10–40% by activity score | 35% | 1,200 tokens |
| Tier 3 (Eligible users) | Bottom 50% of eligible | 25% | 400 tokens |

## Snapshot timing

- Announce retroactively (no pre-announced snapshot — prevents farming)
- Use a block height as the snapshot point
- Exclude the 30 days immediately before TGE (farm prevention)

## Common mistakes

- No per-wallet cap (whales / sybils capture disproportionate share)
- Announcing snapshot date in advance (farming spike then drop-off)
- Airdrop to inactive wallets (immediate sell pressure, no engagement)
- Too many recipients with tiny amounts (gas-inefficient, holders don't care)
- No vesting on large allocations (immediate dump from Tier 1 recipients)

## Claim portal checklist

- [ ] KYC/sanctions screening for restricted jurisdictions
- [ ] Gas-efficient claim (compressed NFT or batch claim)
- [ ] Expiry date on claims (unclaimed tokens return to treasury)
- [ ] On-chain Merkle proof verification
- [ ] Helius webhook for claim monitoring