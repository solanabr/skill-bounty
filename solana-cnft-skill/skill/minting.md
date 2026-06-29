# Minting Compressed NFTs

## Overview

Minting creates a new cNFT leaf in a Bubblegum tree. Two mint modes:
- **Without Collection**: Standalone cNFT
- **With Collection**: cNFT belongs to an MPL-Core collection (requires `BubblegumV2` plugin)

## Minting Without Collection

```typescript
import { mintV2 } from '@metaplex-foundation/mpl-bubblegum'
import { none } from '@metaplex-foundation/umi'

const { signature } = await mintV2(umi, {
  leafOwner: umi.identity.publicKey,
  merkleTree: merkleTree.publicKey,
  metadata: {
    name: 'My Compressed NFT',
    uri: 'https://example.com/my-cnft.json',
    sellerFeeBasisPoints: 500, // 5% royalty
    collection: none(),
    creators: [
      { address: umi.identity.publicKey, verified: false, share: 100 },
    ],
  },
}).sendAndConfirm(umi)
```

## Minting to a Collection

The collection must be an MPL-Core asset with the `BubblegumV2` plugin enabled.

```typescript
import { mintV2 } from '@metaplex-foundation/mpl-bubblegum'
import { publicKey } from '@metaplex-foundation/umi'

await mintV2(umi, {
  leafOwner: umi.identity.publicKey,
  merkleTree: merkleTree.publicKey,
  metadata: {
    name: 'My Collection cNFT',
    uri: 'https://example.com/my-nft.json',
    sellerFeeBasisPoints: 500,
    collection: publicKey('YourCollectionAddressHere'),
    creators: [
      { address: umi.identity.publicKey, verified: false, share: 100 },
    ],
  },
  coreCollection: publicKey('YourCollectionAddressHere'),
}).sendAndConfirm(umi)
```

## Getting Asset ID After Mint

Always parse the leaf from the mint transaction to get the asset ID:

```typescript
import { mintV2, parseLeafFromMintV2Transaction } from '@metaplex-foundation/mpl-bubblegum'

const { signature } = await mintV2(umi, {
  leafOwner: umi.identity.publicKey,
  merkleTree: merkleTree.publicKey,
  metadata: { /* ... */ },
}).sendAndConfirm(umi)

// IMPORTANT: Wait for finalization
const leaf = await parseLeafFromMintV2Transaction(umi, signature)
console.log('Asset ID:', leaf.id)
console.log('Leaf index:', leaf.nonce)
```

### Deriving Asset ID Without a Transaction

```typescript
import { findLeafAssetIdPda } from '@metaplex-foundation/mpl-bubblegum'

const [assetId] = await findLeafAssetIdPda(umi, {
  merkleTree: merkleTree.publicKey,
  leafIndex: 0, // known leaf index
})
```

## Self-Verifying Creators During Mint

Creators can verify themselves at mint time by signing the transaction:

```typescript
await mintV2(umi, {
  leafOwner: umi.identity.publicKey,
  merkleTree: merkleTree.publicKey,
  metadata: {
    name: 'Creator-Verified cNFT',
    uri: 'https://example.com/nft.json',
    sellerFeeBasisPoints: 500,
    collection: none(),
    creators: [
      { address: creator1.publicKey, verified: true, share: 50 },
      { address: creator2.publicKey, verified: true, share: 50 },
    ],
  },
}).sendAndConfirm(umi)

// creator1 and creator2 must be passed as remaining signers
```

## Minting with Self-Signer Metadata

For advanced metadata (symbol, additional fields), construct `MetadataArgsV2Args`:

```typescript
import { mintV2, MetadataArgsV2Args } from '@metaplex-foundation/mpl-bubblegum'

const metadata: MetadataArgsV2Args = {
  name: 'Advanced cNFT',
  uri: 'https://example.com/nft.json',
  sellerFeeBasisPoints: 500,
  collection: none(),
  creators: [],
}

await mintV2(umi, {
  leafOwner: umi.identity.publicKey,
  merkleTree: merkleTree.publicKey,
  metadata,
}).sendAndConfirm(umi)
```

## Public Tree Minting

Anyone can mint from a public tree:

```typescript
await mintV2(umi, {
  leafOwner: recipient.publicKey, // mint to someone else
  merkleTree: publicTree.publicKey,
  metadata: { /* ... */ },
  // treeCreatorOrDelegate still required as signer in some SDK versions
}).sendAndConfirm(umi)
```

## Best Practices

1. **Always parse the leaf** after minting to capture the asset ID
2. **Wait for finalization** before calling `parseLeafFromMintV2Transaction`
3. **Use `none()`** for collection when minting without one
4. **Set royalty basis points** (500 = 5%, 1000 = 10%)
5. **Prefer private trees** for controlled minting
6. **Batch mints** in a single transaction when possible

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `TreeIsFull` | No more leaves available | Create a new tree |
| `InvalidLeafOwner` | Leaf owner not set correctly | Check `leafOwner` parameter |
| `CollectionNotFound` | Collection doesn't have `BubblegumV2` plugin | Enable plugin on collection |
| `Transaction too large` | Too many proofs in tx | Use `truncateCanopy: true` |

## Next Steps

- [Transferring](transferring.md) - Transfer and manage cNFTs
- [DAS API](das-api.md) - Fetch and verify minted cNFTs
