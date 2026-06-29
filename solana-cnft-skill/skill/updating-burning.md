# Updating & Burning cNFTs

## Updating Metadata

Update a cNFT's metadata (name, URI, creators, royalties).

### Update Authority Rules

- **With Collection**: Update authority is the collection authority
- **Without Collection**: Update authority is the tree authority

```typescript
import {
  getAssetWithProof,
  updateMetadataV2,
  UpdateArgsArgs,
} from '@metaplex-foundation/mpl-bubblegum'
import { some, publicKey } from '@metaplex-foundation/umi'

const assetWithProof = await getAssetWithProof(umi, assetId, {
  truncateCanopy: true,
})

const updateArgs: UpdateArgsArgs = {
  name: some('Updated Name'),
  uri: some('https://example.com/updated.json'),
}

await updateMetadataV2(umi, {
  ...assetWithProof,
  currentMetadata: assetWithProof.metadata,
  updateArgs,
  // If cNFT belongs to a collection:
  coreCollection: publicKey('YourCollectionAddressHere'),
}).sendAndConfirm(umi)
```

### Custom Authority

If the update authority differs from the Umi identity:

```typescript
await updateMetadataV2(umi, {
  ...assetWithProof,
  currentMetadata: assetWithProof.metadata,
  updateArgs,
  authority: collectionAuthoritySigner,
  coreCollection: publicKey('CollectionAddress'),
}).sendAndConfirm(umi)
```

### Updating Creators

To update creators, include the full creator array in `updateArgs`:

```typescript
const updateArgs: UpdateArgsArgs = {
  name: some('Updated Name'),
  uri: some('https://example.com/updated.json'),
  creators: some([
    { address: address1, verified: true, share: 50 },
    { address: address2, verified: false, share: 50 },
  ]),
}
```

## Burning

Permanently destroy a cNFT and remove its leaf from the tree.

```typescript
import { getAssetWithProof, burnV2 } from '@metaplex-foundation/mpl-bubblegum'

const assetWithProof = await getAssetWithProof(umi, assetId, {
  truncateCanopy: true,
})

await burnV2(umi, {
  ...assetWithProof,
}).sendAndConfirm(umi)
```

### Burn Using a Delegate

```typescript
await burnV2(umi, {
  ...assetWithProof,
  leafDelegate: delegateSigner, // delegate signs instead
}).sendAndConfirm(umi)
```

## Best Practices

1. **Updates are permanent on-chain** — the previous leaf hash is replaced
2. **Burning releases the leaf slot** — but does NOT reduce rent for the tree account
3. **Always use `truncateCanopy: true`** for both updates and burns
4. **Check update authority** before attempting an update — collection vs tree
5. **Burned cNFTs disappear from DAS** — they cannot be recovered

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `InvalidAuthority` | Not the update authority | Check collection vs tree authority |
| `UpdateAuthorityMismatch` | Wrong authority for collection cNFT | Pass `authority` or `collectionMint` correctly |
| `Transaction too large` | Proof size exceeds limit | Use `truncateCanopy: true` |
| `Invalid proof` | Stale proof data | Re-fetch `getAssetWithProof` |

## Next Steps

- [Collection Verification](collection-verification.md) - Manage collections and creators
- [DAS API](das-api.md) - Fetch and verify updated/burned cNFTs
