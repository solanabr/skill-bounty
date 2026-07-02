# Liquidity Bootstrapping

## The launch liquidity problem

Without enough liquidity at TGE:
- Slippage is extreme → bad user experience
- Price manipulation is easy → death spiral risk
- Market makers won't touch it → perpetuates the problem

**Minimum viable liquidity at TGE:** $500K–$2M for a serious protocol launch.

## Liquidity strategies on Solana (2026)

### 1. DLMM (Dynamic Liquidity Market Maker) — Meteora
- Best for: Controlled price discovery, token launches
- How: Set initial price bin, concentrate liquidity in a range
- Tools: Meteora DLMM, `@meteora-ag/dlmm-sdk`
- Use when: You want tight spreads early and are willing to actively manage

### 2. CLMM (Concentrated Liquidity) — Orca Whirlpools / Raydium
- Best for: Protocols expecting stable price range post-launch
- Tools: Orca SDK, Raydium CLMM
- Use when: You have LP partners willing to provide two-sided liquidity

### 3. CPMM (Constant Product AMM) — Raydium / Orca
- Best for: Long-tail tokens, simpler launches
- Tools: Raydium AMM, legacy Orca pools
- Use when: Simplicity matters more than capital efficiency

### 4. LBP (Liquidity Bootstrapping Pool) — Meteora
- Best for: Fair price discovery, reduces whale front-running
- How: Price starts high and falls over 24–72hrs until buyers step in
- Use when: You don't know the "right" launch price

## Protocol-owned liquidity (POL)

Prefer POL over rented liquidity:
- Treasury provides the initial liquidity
- Fees accrue to the protocol, not external LPs
- More sustainable long-term

**POL sizing rule:** Allocate 3–8% of total token supply to protocol-owned liquidity.

## Launch day checklist

- [ ] Test pool creation on devnet 72hrs before launch
- [ ] Set initial tick/bin range based on target price
- [ ] Verify Streamflow vesting contracts are live before pool opens
- [ ] Have market maker on standby for first 48hrs
- [ ] Monitor pool depth every hour on launch day
- [ ] Set up Helius webhook alerts for large swaps