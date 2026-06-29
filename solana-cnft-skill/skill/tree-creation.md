# Creating Bubblegum Trees

## Introduction

Before minting cNFTs, you need a **Bubblegum Tree** — composed of two on-chain accounts:

1. **Merkle Tree Account**: Holds the merkle tree data (owned by SPL Account Compression program)
2. **Tree Config Account**: PDA storing Bubblegum-specific config (creator, delegate, capacity, mint count)

## Tree Parameters

### Max Depth & Max Buffer Size

| Max Depth | Capacity (`2^depth`) | Recommended Canopy | Approx Cost |
|-----------|---------------------|--------------------|-------------|
| 14 | 16,384 | 8 | ~0.34 SOL |
| 15 | 32,768 | 9 | ~0.46 SOL |
| 16 | 65,536 | 10 | ~0.71 SOL |
| 17 | 131,072 | 11 | ~1.10 SOL |
| 18 | 262,144 | 12 | ~2.10 SOL |
| 19 | 524,288 | 12 | ~4.20 SOL |
| 20 | 1,048,576 | 13 | ~8.50 SOL |
| 24 | 16,777,216 | 15 | ~130 SOL |
| 30 | 1,073,741,824 | 17 | ~2,000 SOL |

**Max Depth**: Determines max leaves = `2^maxDepth`. Cannot be changed after creation.

**Max Buffer Size**: Controls concurrent writes per block. Higher = more parallelism but larger accounts.
- Recommended: 64 for most uses, 1024+ for high-throughput

**Canopy Depth**: Number of upper tree levels cached on-chain.
- Higher canopy = smaller proofs = smaller transactions
- Bubblegum requires minimum canopy depth of 3
- For depth-14: canopy-8 means proofs are 6 nodes (192 bytes) instead of 14

### Public vs Private Trees

- **Private** (`public: false`): Only tree creator/delegate can mint (default)
- **Public** (`public: true`): Anyone can mint

## Creating a Tree

```typescript
import { createTree } from '@metaplex-foundation/mpl-bubblegum'
import { generateSigner } from '@metaplex-foundation/umi'

const merkleTree = generateSigner(umi)

await createTree(umi, {
  merkleTree,
  maxDepth: 14,
  maxBufferSize: 64,
  canopyDepth: 8,
  public: false, // private tree
}).sendAndConfirm(umi)

console.log('Tree address:', merkleTree.publicKey)
```

### With Custom Tree Creator

```typescript
const customCreator = generateSigner(umi)

await createTree(umi, {
  merkleTree,
  maxDepth: 14,
  maxBufferSize: 64,
  canopyDepth: 8,
  treeCreator: customCreator,
  public: true,
}).sendAndConfirm(umi)
```

## Fetching Tree Data

### Fetch Merkle Tree Account

```typescript
import { fetchMerkleTree } from '@metaplex-foundation/mpl-bubblegum'

const merkleTreeAccount = await fetchMerkleTree(umi, merkleTree.publicKey)
console.log('Tree depth:', merkleTreeAccount.treeHeader.maxDepth)
console.log('Sequence number:', merkleTreeAccount.tree.sequenceNumber)
```

### Fetch Tree Config

```typescript
import { fetchTreeConfigFromSeeds } from '@metaplex-foundation/mpl-bubblegum'

const treeConfig = await fetchTreeConfigFromSeeds(umi, {
  merkleTree: merkleTree.publicKey,
})
console.log('Total capacity:', treeConfig.totalCapacity)
console.log('Number minted:', treeConfig.numMinted)
console.log('Is public:', treeConfig.isPublic)
console.log('Creator:', treeConfig.treeCreator)
console.log('Delegate:', treeConfig.treeDelegate)
```

## Tree Delegation

Transfer minting authority to another account:

```typescript
import { setTreeDelegate } from '@metaplex-foundation/mpl-bubblegum'

await setTreeDelegate(umi, {
  merkleTree: merkleTree.publicKey,
  newTreeDelegate: delegate.publicKey,
}).sendAndConfirm(umi)
```

## Best Practices

1. **Choose depth carefully** — Cannot be changed after creation
2. **Canopy depth = depth - 3 minimum** for optimal composability
3. **Private trees** for controlled minting, **public trees** for open mints
4. **Monitor `numMinted`** against `totalCapacity` to know when tree is full
5. **Create large trees strategically** — cost is one-time rent, not per-mint

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `TreeAlreadyExists` | Tree address already used | Generate new merkle tree signer |
| `InvalidDepth` | Max depth not in allowed set | Use valid depth from table above |
| `InsufficientFunds` | Not enough SOL for rent | Fund the creating wallet |
| `TreeIsFull` | All leaves minted | Create a new tree |

## Next Steps

- [Minting](minting.md) - Mint cNFTs from your tree
- [Transferring](transferring.md) - Transfer and manage cNFTs
