---
name: solana-token-forensics
description: Deep forensic analysis of Solana tokens — detect bundle snipers, insiders, rug patterns, and risk signals before you buy
version: 1.0.0
license: MIT
tags: [solana, security, forensics, rug-detection, on-chain-analysis]
---

# Solana Token Forensics

Production-grade token forensic analysis for Solana. Goes beyond static safety checks — performs dynamic on-chain forensics to detect snipers, insiders, and rug patterns.

## When to Use

- Before buying any Solana token (especially new launches)
- Investigating suspicious token activity
- Due diligence for DeFi positions
- Detecting bundle sniper attacks

## Quick Start

```bash
# Analyze a token
analyze-token <TOKEN_ADDRESS>

# Example
analyze-token DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263
```

## Analysis Components

### 1. Token Safety Check
- Mint authority status (can create more tokens?)
- Freeze authority status (can freeze accounts?)
- Token supply distribution
- LP lock verification

### 2. Holder Forensics
- Top holder concentration (% held by top 10/20 wallets)
- Insider detection (first buyers within first N blocks)
- Wallet clustering (related wallets buying together)
- Dump pattern detection

### 3. Bundle Detection
- Multiple wallets buying in same block
- Same payer transaction grouping
- Sniper timing analysis (first slot after liquidity addition)
- Coordinated buy patterns

### 4. Transaction Forensics
- First buyer analysis (who bought first, how much)
- Buy/sell ratio over time
- Large transaction detection
- Liquidity removal patterns

### 5. Risk Scoring
- 0-100 risk score with breakdown
- Category: SAFE / LOW_RISK / MEDIUM_RISK / HIGH_RISK / CRITICAL
- Actionable recommendations

## API Requirements

- **Helius API** (free tier: 100K credits/mo) — DAS, transactions, accounts
- **Solana RPC** (public or custom) — on-chain queries
- **Jupiter API** (free) — pricing and routing data

## Architecture

```
skill/
├── SKILL.md              # This file (entry point)
├── forensics-engine.md   # Core analysis logic
├── risk-scoring.md       # Scoring methodology
└── api-reference.md      # API usage guide

agents/
└── token-forensics-agent.md  # Agent configuration

commands/
└── analyze-token.md      # Token analysis command
```

## Limitations

- Works best with tokens that have >100 transactions
- New tokens (<1 hour old) may have limited data
- Bundle detection relies on same-slot analysis
- LP lock detection depends on known lock programs
