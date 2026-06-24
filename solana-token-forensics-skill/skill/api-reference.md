# API Reference

## Required APIs

### 1. Helius API (Primary)
- **Free tier**: 100K credits/month
- **Base URL**: `https://mainnet.helius-rpc.com/?api-key=<KEY>`
- **DAS endpoint**: `https://mainnet.helius-rpc.com/?api-key=<KEY>`
- **Features**: DAS (Digital Asset Standard), enhanced transactions, webhooks

#### Key Methods
```bash
# Get token metadata (DAS)
curl -X POST https://mainnet.helius-rpc.com/?api-key=$HELIUS_KEY \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "getAsset",
    "params": { "id": "<TOKEN_MINT>" }
  }'

# Get holders (DAS)
curl -X POST https://mainnet.helius-rpc.com/?api-key=$HELIUS_KEY \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "getAssetHolders",
    "params": { "id": "<TOKEN_MINT>", "limit": 100 }
  }'

# Get enhanced transactions
curl "https://mainnet.helius-rpc.com/?api-key=$HELIUS_KEY&method=getTransactionHistory&limit=100&address=<TOKEN_MINT>"
```

### 2. Solana Public RPC (Fallback)
- **Base URL**: `https://api.mainnet-beta.solana.com`
- **Rate limit**: 100 requests/second (shared)
- **Features**: Standard RPC methods

#### Key Methods
```bash
# Get token supply
curl -X POST https://api.mainnet-beta.solana.com \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "getTokenSupply",
    "params": ["<TOKEN_MINT>"]
  }'

# Get token accounts by holder
curl -X POST https://api.mainnet-beta.solana.com \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "getTokenAccountsByOwner",
    "params": [
      "<HOLDER_ADDRESS>",
      { "mint": "<TOKEN_MINT>" },
      { "encoding": "jsonParsed" }
    ]
  }'

# Get signatures for token address
curl -X POST https://api.mainnet-beta.solana.com \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "getSignaturesForAddress",
    "params": ["<TOKEN_MINT>", { "limit": 100 }]
  }'

# Get transaction details
curl -X POST https://api.mainnet-beta.solana.com \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "getTransaction",
    "params": ["<SIGNATURE>", { "encoding": "jsonParsed" }]
  }'
```

### 3. Jupiter API (Pricing)
- **Base URL**: `https://api.jup.ag`
- **Free**: No key required
- **Features**: Token pricing, route optimization

```bash
# Get token price
curl "https://api.jup.ag/price/v2?ids=<TOKEN_MINT>"

# Get token list
curl "https://token.jup.ag/all"
```

### 4. Solscan API (Optional Enhancement)
- **Free tier**: 30 requests/second
- **Base URL**: `https://public-api.solscan.io`
- **Features**: Token holder list, transaction history

```bash
# Get token holders
curl "https://public-api.solscan.io/token/holders?tokenAddress=<TOKEN_MINT>&limit=20"

# Get token market data
curl "https://public-api.solscan.io/market/token/<TOKEN_MINT>"
```

## Rate Limiting

- Helius: 100K credits/mo (1 credit per enhanced transaction)
- Solana RPC: 100 req/s shared
- Jupiter: No documented limit
- Solscan: 30 req/s

**Strategy**: Use Helius for enhanced data, Solana RPC for basic queries, Jupiter for pricing.

## Environment Variables

```bash
export HELIUS_API_KEY="your-key-here"     # Optional but recommended
export SOLANA_RPC_URL="https://api.mainnet-beta.solana.com"  # Or custom
```
