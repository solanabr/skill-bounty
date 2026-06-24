---
name: analyze-token
description: Analyze a Solana token for safety risks, bundle snipers, and rug patterns
usage: analyze-token <TOKEN_ADDRESS>
args:
  - name: TOKEN_ADDRESS
    description: Solana token mint address
    required: true
---

# analyze-token

Run forensic analysis on a Solana token.

## Usage

```bash
analyze-token DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263
```

## What It Does

1. Checks token safety (mint/freeze authority)
2. Analyzes holder distribution
3. Detects bundle sniper activity
4. Generates risk score (0-100)
5. Provides actionable recommendation

## Requirements

- Node.js 18+
- `@solana/web3.js` package
- Helius API key (optional, for enhanced data)

## Examples

```bash
# Analyze BONK token
analyze-token DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263

# With Helius API key
HELIUS_API_KEY=your-key analyze-token <TOKEN>
```
