# 🔍 solana-token-forensics

Deep forensic analysis of Solana tokens — detect bundle snipers, insiders, rug patterns, and risk signals before you buy.

## Why This Exists

Solana is full of bundle snipers, insider trading, and rug pulls. Existing tools like RugCheck perform **static** checks (mint authority, freeze authority). This tool performs **dynamic on-chain forensics**:

- **Bundle Detection** — Find coordinated buying (multiple wallets, same block)
- **Insider Detection** — Who bought first? Did they buy before liquidity?
- **Holder Forensics** — Top holder concentration, wallet clustering
- **Risk Scoring** — 0-100 score with actionable breakdown

## Quick Start

```bash
# Install
git clone https://github.com/FAKE143TR/solana-token-forensics.git
cd solana-token-forensics
./install.sh

# Analyze a token
analyze-token DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263
```

## Usage

### CLI

```bash
# Basic analysis
analyze-token <TOKEN_ADDRESS>

# With Helius API key (recommended)
HELIUS_API_KEY=your-key analyze-token <TOKEN_ADDRESS>
```

### Programmatic

```typescript
import { TokenForensics } from 'solana-token-forensics';

const forensics = new TokenForensics(rpcUrl, heliusKey);
const result = await forensics.analyze(tokenAddress);
console.log(`Risk Score: ${result.riskScore}/100`);
```

## Example Output

```
🔍 SOLANA TOKEN FORENSICS REPORT
═══════════════════════════════════

Token: DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263

━━━ RISK SCORE ━━━
Score: 42/100
Category: MEDIUM_RISK 🟡

━━━ KEY FINDINGS ━━━
✅ Mint authority: revoked (safe)
✅ Freeze authority: revoked (safe)
⚠️ Top 10 holders own 45% of supply
⚠️ 3 bundle transactions detected
ℹ️ First buyer: 7gU6...xYz2 (bought 0.3s after liquidity)

━━━ RECOMMENDATION ━━━
MEDIUM RISK — Proceed with caution.
```

## Architecture

Progressive loading — starts with SKILL.md, loads detailed docs as needed:

```
skill/
├── SKILL.md              # Entry point
├── forensics-engine.md   # Core analysis logic
├── risk-scoring.md       # Scoring methodology
└── api-reference.md      # API usage guide

agents/
└── token-forensics-agent.md

commands/
└── analyze-token.md
```

## API Requirements

| API | Free Tier | Purpose |
|-----|-----------|---------|
| Helius | 100K credits/mo | DAS, enhanced transactions |
| Solana RPC | 100 req/s | Basic on-chain queries |
| Jupiter | Unlimited | Token pricing |

## Risk Scoring

| Score | Category | Meaning |
|-------|----------|---------|
| 0-20 | SAFE ✅ | Low risk, standard checks |
| 21-40 | LOW_RISK 🟢 | Minor concerns |
| 41-60 | MEDIUM_RISK 🟡 | Proceed with caution |
| 61-80 | HIGH_RISK 🟠 | Significant risks |
| 81-100 | CRITICAL 🔴 | Avoid |

## License

MIT
