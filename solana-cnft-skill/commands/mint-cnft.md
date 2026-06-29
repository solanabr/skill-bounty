---
description: "Mint a compressed NFT into a Bubblegum V2 tree"
---

You are minting a compressed NFT. This command guides you through the minting process, including capturing the asset ID from the transaction.

## Overview

1. Set up Umi with mplBubblegum plugin
2. Define metadata
3. Send mintV2 transaction
4. Parse asset ID from the transaction
5. Verify the minted cNFT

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

## Step 2: Define Metadata

```typescript
import { none } from '@metaplex-foundation/umi'

const metadata = {
  name: 'My Compressed NFT #1',
  uri: 'https://arweave.net/METADATA_HASH',
  sellerFeeBasisPoints: 500, // 5%
  collection: none(),
  creators: [
    { address: umi.identity.publicKey, verified: false, share: 100 },
  ],
}
```

## Step 3: Mint

```typescript
import { mintV2 } from '@metaplex-foundation/mpl-bubblegum'

const merkleTree = 'TREE_ADDRESS_HERE'

const { signature } = await mintV2(umi, {
  leafOwner: umi.identity.publicKey,
  merkleTree,
  metadata,
}).sendAndConfirm(umi)

console.log('Mint signature:', signature)
```

## Step 4: Get Asset ID

```typescript
import { parseLeafFromMintV2Transaction } from '@metaplex-foundation/mpl-bubblegum'

// Wait for finalization
const leaf = await parseLeafFromMintV2Transaction(umi, signature)
console.log('Asset ID:', leaf.id)
console.log('Leaf index:', leaf.nonce)
```

## Step 5: Verify

```typescript
const asset = await umi.rpc.getAsset(leaf.id)
console.log('Owner:', asset.ownership.owner)
console.log('Name:', asset.content.metadata.name)
```

## Mint to Collection

```typescript
import { publicKey } from '@metaplex-foundation/umi'

await mintV2(umi, {
  leafOwner: umi.identity.publicKey,
  merkleTree,
  metadata: {
    ...metadata,
    collection: publicKey('COLLECTION_ADDRESS'),
  },
  coreCollection: publicKey('COLLECTION_ADDRESS'),
}).sendAndConfirm(umi)
```

## Example Output

```
Mint signature: 3v...
Asset ID: 9x...
Leaf index: 0
Owner: 8x...
Name: My Compressed NFT #1
```

## Next Steps

- Transfer: `/transfer-cnft` (use transferring.md skill)
- Fetch cNFTs: `/fetch-cnfts`
