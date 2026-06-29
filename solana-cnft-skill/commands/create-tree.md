---
description: "Create a new Bubblegum V2 merkle tree for compressed NFTs"
---

You are creating a Bubblegum V2 merkle tree. This command guides you through the process of allocating a new tree on-chain.

## Overview

1. Set up Umi with mplBubblegum plugin
2. Generate merkle tree keypair
3. Determine tree parameters (depth, buffer, canopy)
4. Send createTree transaction
5. Verify the tree config

## Step 1: Umi Setup

```typescript
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults'
import { mplBubblegum } from '@metaplex-foundation/mpl-bubblegum'
import { keypairIdentity } from '@metaplex-foundation/umi'
import { readFileSync } from 'fs'

const umi = createUmi('https://api.devnet.solana.com')
  .use(mplBubblegum())
  .use(keypairIdentity(umi.eddsa.createKeypairFromSecretKey(
    new Uint8Array(JSON.parse(readFileSync('wallet.json', 'utf-8')))
  )))
```

## Step 2: Generate Tree Keypair

```typescript
import { generateSigner } from '@metaplex-foundation/umi'

const merkleTree = generateSigner(umi)
console.log('Tree address:', merkleTree.publicKey)
```

## Step 3: Choose Parameters

Based on your needs:
- **Depth 14** (16K cNFTs, ~0.34 SOL) — Small projects, gaming items
- **Depth 16** (65K cNFTs, ~0.71 SOL) — Medium collections
- **Depth 18** (262K cNFTs, ~2.10 SOL) — Large collections
- **Depth 20** (1M cNFTs, ~8.50 SOL) — Mass adoption

## Step 4: Create Tree

```typescript
import { createTree } from '@metaplex-foundation/mpl-bubblegum'

const { signature } = await createTree(umi, {
  merkleTree,
  maxDepth: 14,
  maxBufferSize: 64,
  canopyDepth: 8,
  public: false,
}).sendAndConfirm(umi)

console.log('Tree created!')
console.log('Signature:', signature)
console.log('Tree address:', merkleTree.publicKey)
```

## Step 5: Verify

```typescript
import { fetchTreeConfigFromSeeds } from '@metaplex-foundation/mpl-bubblegum'

const treeConfig = await fetchTreeConfigFromSeeds(umi, {
  merkleTree: merkleTree.publicKey,
})
console.log('Creator:', treeConfig.treeCreator)
console.log('Capacity:', treeConfig.totalCapacity.toString())
console.log('Minted:', treeConfig.numMinted.toString())
console.log('Public:', treeConfig.isPublic)
```

## Example Output

```
Tree address: 7X...
Tree created!
Signature: 5V...
Creator: 8x...
Capacity: 16384
Minted: 0
Public: false
```

## Next Steps

- Mint cNFTs: `/mint-cnft`
- Fetch cNFTs: `/fetch-cnfts`
