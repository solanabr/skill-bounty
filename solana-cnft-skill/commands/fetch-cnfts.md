---
description: "Fetch compressed NFTs by owner, collection, or asset ID using the DAS API"
---

You are fetching compressed NFTs. This command queries the DAS API to find and display cNFT data.

## Overview

1. Set up Umi with mplBubblegum plugin (auto-registers DAS)
2. Choose fetch method (by owner, collection, or asset ID)
3. Display results
4. Handle pagination

## Step 1: Umi Setup

```typescript
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults'
import { mplBubblegum } from '@metaplex-foundation/mpl-bubblegum'
import { publicKey } from '@metaplex-foundation/umi'

const umi = createUmi('https://api.devnet.solana.com')
  .use(mplBubblegum()) // DAS API auto-registered
```

## Step 2: Fetch by Owner

```typescript
const result = await umi.rpc.getAssetsByOwner({
  owner: publicKey('WALLET_ADDRESS'),
})

console.log(`Found ${result.total} cNFTs`)
console.log('Items:', result.items.map(a => ({
  id: a.id,
  name: a.content.metadata.name,
  uri: a.content.metadata.uri,
})))
```

## Step 3: Fetch by Collection

```typescript
const result = await umi.rpc.getAssetsByGroup({
  groupKey: 'collection',
  groupValue: publicKey('COLLECTION_ADDRESS'),
})

console.log(`Collection has ${result.total} cNFTs`)
```

## Step 4: Fetch Single Asset

```typescript
const asset = await umi.rpc.getAsset(publicKey('ASSET_ID'))
console.log('Asset:', {
  owner: asset.ownership.owner,
  name: asset.content.metadata.name,
  royalty: asset.royalty.basisPoints,
  tree: asset.compression.tree,
  leafIndex: asset.compression.leaf_id,
})
```

## Step 5: Fetch Asset Proof

```typescript
const proof = await umi.rpc.getAssetProof(publicKey('ASSET_ID'))
console.log('Proof:', {
  root: proof.root,
  proofNodes: proof.proof.length,
  tree: proof.tree_id,
  nodeIndex: proof.node_index,
})
```

## Example Output

```
Found 3 cNFTs
Items:
  - 9x... "My cNFT #1" https://...
  - 7x... "My cNFT #2" https://...
  - 3x... "My cNFT #3" https://...
```

## Next Steps

- Create tree: `/create-tree`
- Mint cNFT: `/mint-cnft`
