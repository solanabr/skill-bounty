# Metaplex DAS API

## Overview

The Metaplex Digital Asset Standard (DAS) API is an RPC extension required for all cNFT read operations. Standard Solana RPCs cannot fetch cNFT data because cNFTs don't have dedicated accounts — their data is hashed into merkle tree leaves.

The DAS API plugin is **automatically registered** when you call `.use(mplBubblegum())` on your Umi instance.

## Fetching Single Assets

### getAsset

```typescript
import { publicKey } from '@metaplex-foundation/umi'

const asset = await umi.rpc.getAsset(assetId)
console.log('Owner:', asset.ownership.owner)
console.log('Name:', asset.content.metadata.name)
console.log('URI:', asset.content.metadata.uri)
console.log('Royalty:', asset.royalty.basisPoints)
console.log('Compression info:', asset.compression)
// asset.compression contains:
//   - tree: merkle tree address
//   - leaf_id: nonce/index
//   - data_hash
//   - creator_hash
```

### getAssetProof

```typescript
const proof = await umi.rpc.getAssetProof(assetId)
console.log('Root:', proof.root)
console.log('Proof nodes:', proof.proof)
console.log('Tree:', proof.tree_id)
console.log('Node index:', proof.node_index)
```

## Fetching Multiple Assets

### By Owner

```typescript
const result = await umi.rpc.getAssetsByOwner({
  owner: publicKey('WalletAddressHere'),
})
console.log('Total cNFTs:', result.total)
console.log('Page:', result.items)

// Pagination
const nextPage = await umi.rpc.getAssetsByOwner({
  owner: publicKey('WalletAddressHere'),
  page: 2,
  limit: 100,
})
```

### By Collection

```typescript
const result = await umi.rpc.getAssetsByGroup({
  groupKey: 'collection',
  groupValue: publicKey('CollectionAddressHere'),
})
```

### By Creator

```typescript
const result = await umi.rpc.getAssetsByCreator({
  creator: publicKey('CreatorAddressHere'),
})
```

## Asset With Proof (for Write Operations)

The `getAssetWithProof` helper combines `getAsset` + `getAssetProof` and formats the result for write instructions:

```typescript
import { getAssetWithProof } from '@metaplex-foundation/mpl-bubblegum'

const assetWithProof = await getAssetWithProof(umi, assetId, {
  truncateCanopy: true, // reduces tx size
})

// Can be spread directly into transferV2, burnV2, updateMetadataV2, etc.
await transferV2(umi, {
  ...assetWithProof,
  leafOwner: umi.identity,
  newLeafOwner: newOwner.publicKey,
}).sendAndConfirm(umi)
```

## Manual Proof Construction

If you need to construct the proof parameters manually:

| Parameter | DAS Source |
|-----------|------------|
| Leaf Owner | `getAsset().ownership.owner` |
| Leaf Delegate | `getAsset().ownership.delegate` (defaults to owner) |
| Merkle Tree | `getAsset().compression.tree` or `getAssetProof().tree_id` |
| Root | `getAssetProof().root` |
| Data Hash | `getAsset().compression.data_hash` |
| Creator Hash | `getAsset().compression.creator_hash` |
| Nonce | `getAsset().compression.leaf_id` |
| Index | `getAssetProof().node_index - 2^maxDepth` |
| Proof | `getAssetProof().proof` |

## Supported RPC Providers

| Provider | DAS Support | Notes |
|----------|-------------|-------|
| Helius | Full | Recommended for production |
| Triton | Full | Enterprise-grade |
| Shyft | Full | Good for development |
| Solana Mainnet-Beta | None | Cannot fetch cNFTs |

## Error Handling

```typescript
try {
  const asset = await umi.rpc.getAsset(assetId)
} catch (error) {
  if (error.message.includes('Asset not found')) {
    console.log('cNFT does not exist or is burned')
  } else if (error.message.includes('not supported')) {
    console.log('RPC does not support DAS API')
  } else {
    console.error('DAS API error:', error)
  }
}
```

## Transaction Size Resolution

### truncateCanopy

When getting "Transaction too large" errors, use `truncateCanopy: true`:

```typescript
const assetWithProof = await getAssetWithProof(umi, assetId, {
  truncateCanopy: true, // removes proof nodes already in canopy
})
```

This adds an extra RPC call to fetch the merkle tree config but significantly reduces proof size.

### Address Lookup Tables

For very deep trees where even truncated proofs exceed the limit:

```typescript
// Use versioned transactions with ALTs
// See Metaplex docs for Address Lookup Table integration
```

## Best Practices

1. **Always call `getAssetWithProof` immediately before write operations** — proofs stale quickly
2. **Use `truncateCanopy: true`** as default for all write operations
3. **Cache DAS results** for read-only operations (display, gallery views)
4. **Paginate large result sets** — use `page` and `limit` parameters
5. **Handle DAS API errors gracefully** — fall back to "unable to fetch" state
6. **Verify RPC supports DAS** before relying on cNFT functionality

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `Asset not found` | cNFT doesn't exist or burned | Verify asset ID |
| `Method not supported` | RPC doesn't support DAS | Switch to Helius/Triton/Shyft |
| `Transaction too large` | Proof too big for tx | Use `truncateCanopy: true` |
| `Invalid proof` | Stale proof data | Re-fetch immediately before submit |

## Next Steps

- [Bubblegum Overview](bubblegum-overview.md) - Understand cNFT concepts
- [Tree Creation](tree-creation.md) - Create your first tree
- [Minting](minting.md) - Mint cNFTs
