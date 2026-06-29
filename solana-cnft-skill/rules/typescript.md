---
globs:
  - "**/*.ts"
  - "**/*.tsx"
  - "**/*.js"
exclude:
  - "**/node_modules/**"
  - "**/dist/**"
---

# TypeScript Code Standards for Solana cNFT Projects

## Type Safety

### Always use proper types from SDKs

```typescript
// BAD
const metadata = { name: 'test', uri: '...' }

// GOOD
import { MetadataArgsV2Args } from '@metaplex-foundation/mpl-bubblegum'
const metadata: MetadataArgsV2Args = {
  name: 'test',
  uri: '...',
  sellerFeeBasisPoints: 500,
  collection: none(),
  creators: [],
}
```

### Use none() instead of null/undefined

```typescript
// BAD
collection: null

// GOOD
import { none } from '@metaplex-foundation/umi'
collection: none()
```

## Error Handling

### Always handle DAS API errors

```typescript
try {
  const asset = await umi.rpc.getAsset(assetId)
} catch (error) {
  if (error.message.includes('not found')) {
    // Handle not found
  }
}
```

## Async/Await

### Always await transaction confirmations

```typescript
// GOOD
const { signature } = await mintV2(umi, { ... }).sendAndConfirm(umi)

// BAD - missing await
mintV2(umi, { ... }).sendAndConfirm(umi)
```

## Proof Management

### Never cache proofs for write operations

```typescript
// GOOD - fetch immediately before use
const proof = await getAssetWithProof(umi, assetId, { truncateCanopy: true })
await transferV2(umi, { ...proof, ... })
```

## Formatting

```bash
npx prettier --write "**/*.{ts,tsx,json}"
```
