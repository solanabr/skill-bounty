# Collections & Creator Verification

## Collections in Bubblegum V2

Bubblegum V2 uses **MPL-Core Collections** (not Token Metadata). Collections must have the `BubblegumV2` plugin enabled.

### Setting a Collection

Set or change the MPL-Core collection on an existing cNFT:

```typescript
import {
  getAssetWithProof,
  setCollectionV2,
  MetadataArgsV2Args,
} from '@metaplex-foundation/mpl-bubblegum'
import { unwrapOption, publicKey, generateSigner } from '@metaplex-foundation/umi'

const assetWithProof = await getAssetWithProof(umi, assetId, {
  truncateCanopy: true,
})

const collection = unwrapOption(assetWithProof.metadata.collection)

const metadata: MetadataArgsV2Args = {
  name: assetWithProof.metadata.name,
  uri: assetWithProof.metadata.uri,
  sellerFeeBasisPoints: assetWithProof.metadata.sellerFeeBasisPoints,
  collection: collection?.key ?? null,
  creators: assetWithProof.metadata.creators,
}

const newCollectionAuthority = generateSigner(umi)

await setCollectionV2(umi, {
  ...assetWithProof,
  metadata,
  newCollectionAuthority,
  newCoreCollection: publicKey('NewCollectionAddressHere'),
}).sendAndConfirm(umi)
```

### Removing a Collection

```typescript
import { getAssetWithProof, setCollectionV2 } from '@metaplex-foundation/mpl-bubblegum'

const assetWithProof = await getAssetWithProof(umi, assetId, {
  truncateCanopy: true,
})

await setCollectionV2(umi, {
  ...assetWithProof,
  authority: collectionAuthoritySigner,
  coreCollection: collectionAddress,
}).sendAndConfirm(umi)
```

## Creator Verification

### Verify a Creator

Sets the `verified` flag on a creator entry. The creator being verified must sign.

```typescript
import {
  getAssetWithProof,
  verifyCreatorV2,
  MetadataArgsV2Args,
} from '@metaplex-foundation/mpl-bubblegum'
import { unwrapOption, none } from '@metaplex-foundation/umi'

const assetWithProof = await getAssetWithProof(umi, assetId, {
  truncateCanopy: true,
})

const collectionOption = unwrapOption(assetWithProof.metadata.collection)

const metadata: MetadataArgsV2Args = {
  name: assetWithProof.metadata.name,
  uri: assetWithProof.metadata.uri,
  sellerFeeBasisPoints: assetWithProof.metadata.sellerFeeBasisPoints,
  collection: collectionOption ? collectionOption.key : none(),
  creators: assetWithProof.metadata.creators,
}

await verifyCreatorV2(umi, {
  ...assetWithProof,
  metadata,
  creator: umi.identity, // the creator being verified signs
}).sendAndConfirm(umi)
```

### Unverify a Creator

```typescript
import {
  getAssetWithProof,
  unverifyCreatorV2,
  MetadataArgsV2Args,
} from '@metaplex-foundation/mpl-bubblegum'
import { unwrapOption, none } from '@metaplex-foundation/umi'

const assetWithProof = await getAssetWithProof(umi, assetId, {
  truncateCanopy: true,
})

const metadata: MetadataArgsV2Args = {
  name: assetWithProof.metadata.name,
  uri: assetWithProof.metadata.uri,
  sellerFeeBasisPoints: assetWithProof.metadata.sellerFeeBasisPoints,
  collection: unwrapOption(assetWithProof.metadata.collection)?.key ?? none(),
  creators: assetWithProof.metadata.creators,
}

await unverifyCreatorV2(umi, {
  ...assetWithProof,
  metadata,
  creator: umi.identity,
}).sendAndConfirm(umi)
```

## Fetching cNFTs by Collection

```typescript
const result = await umi.rpc.getAssetsByGroup({
  groupKey: 'collection',
  groupValue: collectionAddress,
})
console.log('Total in collection:', result.total)
console.log('cNFTs:', result.items)
```

## Best Practices

1. **Enable `BubblegumV2` plugin** on MPL-Core collections before minting
2. **Creators self-verify at mint time** by signing as remaining accounts
3. **Collection updates require collection authority** — not tree owner
4. **Use `unwrapOption` safely** — collection can be `none()`
5. **Verify creators after transfers** — verification persists through transfers

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `CollectionNotFound` | Collection missing `BubblegumV2` plugin | Enable plugin on MPL-Core collection |
| `InvalidCollectionAuthority` | Wrong signer for collection | Use collection update authority |
| `CreatorAlreadyVerified` | Creator already verified | Unverify first or skip |
| `CreatorNotVerified` | Creator not set on metadata | Add creator to metadata first |

## Next Steps

- [DAS API](das-api.md) - Fetch and query cNFT data
- [Resources](resources.md) - SDK links and references
