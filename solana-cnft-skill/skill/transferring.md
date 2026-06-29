# Transferring, Delegating, Freezing, and Thawing cNFTs

## Prerequisite: getAssetWithProof

Every write operation on a cNFT requires proof data from the DAS API. Always fetch it immediately before submitting:

```typescript
import { getAssetWithProof } from '@metaplex-foundation/mpl-bubblegum'

const assetWithProof = await getAssetWithProof(umi, assetId, {
  truncateCanopy: true, // prevents "Transaction too large" errors
})
```

The `assetWithProof` object contains: `leafOwner`, `leafDelegate`, `merkleTree`, `root`, `dataHash`, `creatorHash`, `nonce`, `index`, `proof`, `metadata`.

**Important**: `getAssetWithProof` requires the DAS API plugin on your Umi instance. Add `.use(dasApi())` during setup:

```typescript
import { dasApi } from '@metaplex-foundation/digital-asset-standard-api'

const umi = createUmi('https://api.devnet.solana.com')
  .use(mplBubblegum())
  .use(dasApi())
  .use(keypairIdentity(yourKeypair))
```

## Transferring

### Transfer to a New Owner

```typescript
import { transferV2 } from '@metaplex-foundation/mpl-bubblegum'
import { publicKey } from '@metaplex-foundation/umi'

const assetWithProof = await getAssetWithProof(umi, assetId, {
  truncateCanopy: true,
})

await transferV2(umi, {
  ...assetWithProof,
  newLeafOwner: publicKey('NewOwnerAddressHere'),
}).sendAndConfirm(umi)
```

### Transfer Using a Delegate

```typescript
await transferV2(umi, {
  ...assetWithProof,
  leafDelegate: delegateSigner, // delegate signs instead
  newLeafOwner: publicKey('NewOwnerAddressHere'),
}).sendAndConfirm(umi)
```

After transfer, the delegate resets to the new owner.

## Delegating

### Approve a Delegate

Delegate authority can transfer, burn, and freeze on the owner's behalf.

```typescript
import { delegate } from '@metaplex-foundation/mpl-bubblegum'

const assetWithProof = await getAssetWithProof(umi, assetId, {
  truncateCanopy: true,
})

await delegate(umi, {
  ...assetWithProof,
  leafOwner: umi.identity,
  previousLeafDelegate: umi.identity.publicKey, // current delegate (or owner)
  newLeafDelegate: publicKey('DelegateAddressHere'),
}).sendAndConfirm(umi)
```

### Revoke a Delegate

Set the new delegate back to the owner's address:

```typescript
await delegate(umi, {
  ...assetWithProof,
  leafOwner: umi.identity,
  previousLeafDelegate: currentDelegatePublicKey,
  newLeafDelegate: umi.identity.publicKey, // revoke by delegating to self
}).sendAndConfirm(umi)
```

## Freezing and Thawing

Bubblegum V2 supports two freeze mechanisms:

### Asset-Level Freeze (Leaf Delegate)

Freezes an individual cNFT by assigning a freeze authority:

```typescript
import { delegateAndFreezeV2 } from '@metaplex-foundation/mpl-bubblegum'

const assetWithProof = await getAssetWithProof(umi, assetId, {
  truncateCanopy: true,
})

// Combines delegate + freeze in one instruction
await delegateAndFreezeV2(umi, {
  ...assetWithProof,
  leafOwner: umi.identity,
  newLeafDelegate: publicKey('FreezeAuthorityAddressHere'),
}).sendAndConfirm(umi)
```

### Thaw a cNFT

```typescript
import { thawV2 } from '@metaplex-foundation/mpl-bubblegum'

const assetWithProof = await getAssetWithProof(umi, assetId, {
  truncateCanopy: true,
})

await thawV2(umi, {
  ...assetWithProof,
}).sendAndConfirm(umi)
```

### Collection-Level Freeze (PermanentFreezeDelegate)

For collections with the `PermanentFreezeDelegate` plugin, any cNFT in the collection can be frozen/thawed by the collection authority without assigning per-asset delegates.

## Soulbound NFTs

Make a cNFT permanently non-transferable (irreversible):

```typescript
import { setNonTransferableV2 } from '@metaplex-foundation/mpl-bubblegum'
import { publicKey } from '@metaplex-foundation/umi'

const assetWithProof = await getAssetWithProof(umi, assetId, {
  truncateCanopy: true,
})

await setNonTransferableV2(umi, {
  ...assetWithProof,
  coreCollection: publicKey('YourCollectionAddressHere'),
}).sendAndConfirm(umi)
```

**WARNING**: This is irreversible. The cNFT can never be transferred again.

### Creating a Soulbound at Mint Time

Set up an MPL-Core collection with `PermanentFreezeDelegate` plugin, then mint cNFTs into it. The cNFTs inherit the soulbound property.

## Best Practices

1. **Always call `getAssetWithProof` immediately before submitting** — proofs become stale if the tree is modified between fetch and submit
2. **Use `truncateCanopy: true`** to reduce transaction size
3. **High-concurrency scenarios**: fetch and submit in the same atomic flow
4. **Delegate resets after transfer** — the new owner must re-delegate if needed
5. **Soulbound is final** — only use `setNonTransferableV2` when certain

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `Transaction too large` | Proof exceeds 1232-byte limit | Use `truncateCanopy: true` or Address Lookup Tables |
| `Invalid proof` | Proof is stale (tree modified) | Re-fetch `getAssetWithProof` immediately before submit |
| `InvalidAuthority` | Wrong signer for operation | Verify `leafOwner` or `leafDelegate` is correct |
| `CannotTransferSoulbound` | cNFT is soulbound | Cannot transfer — design decision |

## Next Steps

- [Updating & Burning](updating-burning.md) - Modify metadata or destroy cNFTs
- [Collection Verification](collection-verification.md) - Manage collections and creators
