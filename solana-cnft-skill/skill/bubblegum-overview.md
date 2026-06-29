# Bubblegum V2 Overview

## What Are Compressed NFTs (cNFTs)?

Compressed NFTs (cNFTs) are NFTs that store their data off-chain, using **Concurrent Merkle Trees** on-chain to verify ownership and authenticity. Instead of creating a full Solana account for each NFT (which costs ~0.01 SOL in rent), cNFTs exist as hashed **leaves** in a merkle tree.

This reduces storage cost by ~100x — minting 1M cNFTs costs ~5 SOL total, not ~10,000 SOL.

## How It Works

```
                    ┌─────────────────────┐
                    │   Merkle Tree Root   │
                    │    (stored on-chain) │
                    └──────────┬──────────┘
                               │
             ┌─────────────────┼─────────────────┐
             │                 │                  │
      ┌──────┴──────┐   ┌──────┴──────┐    ┌─────┴──────┐
      │   Node 1    │   │   Node 2    │    │   Node 3   │
      └──────┬──────┘   └──────┬──────┘    └──────┬─────┘
             │                 │                   │
        ┌────┴────┐       ┌────┴────┐        ┌────┴────┐
        │ Leaf 0  │       │ Leaf 1  │        │ Leaf 2  │
        │ (cNFT)  │       │ (cNFT)  │        │ (cNFT)  │
        └─────────┘       └─────────┘        └─────────┘
```

- **Leaves**: Each leaf is a hash of the cNFT's data (owner, delegate, metadata hash, creator hash)
- **Proof**: A list of sibling hashes that proves a leaf belongs to the tree
- **Canopy**: Cached upper tree nodes stored on-chain to reduce proof size in transactions

## Bubblegum V2 vs V1

| Feature | V1 (Legacy) | V2 (Recommended) |
|---------|-------------|------------------|
| Collections | Token Metadata | MPL-Core (with `BubblegumV2` plugin) |
| Leaf format | LeafSchemaV1 | LeafSchemaV2 |
| Decompression | Supported | Not supported |
| Freeze/Thaw | Not supported | Supported |
| Soulbound NFTs | Not supported | Supported |
| Royalty enforcement | Manual | Via MPL-Core plugins |
| Permanent delegates | Not supported | Supported (transfer, freeze, burn) |

## Cost Comparison

| Number of cNFTs | Total Cost | Cost per cNFT |
|-----------------|------------|---------------|
| 10,000 | ~0.27 SOL | ~0.000027 SOL |
| 100,000 | ~0.77 SOL | ~0.000008 SOL |
| 1,000,000 | ~5.31 SOL | ~0.000005 SOL |
| 100,000,000 | ~507 SOL | ~0.000005 SOL |

vs regular NFTs: ~0.01 SOL per NFT (rent + mint)

## Key Concepts

### Concurrent Merkle Trees
A merkle tree that supports multiple concurrent updates. The SPL Account Compression program manages the tree, handling concurrent writes using a **change log** system.

### Merkle Tree Canopy
A configurable number of upper tree nodes stored on-chain. Higher canopy = smaller proofs in transactions = lower chance of "Transaction too large" errors.

### DAS API
The Metaplex Digital Asset Standard API is an RPC extension that indexes cNFT data from transaction history. Required for all cNFT read operations.

### Asset ID
Each cNFT has a deterministic asset ID derived from the merkle tree address and leaf index:
```
assetId = PDA("asset", merkleTree, leafIndex)
```

## Available Operations

| Operation | V2 Function | Description |
|-----------|-------------|-------------|
| Create Tree | `createTree` | Allocate a new merkle tree |
| Mint | `mintV2` | Create a new cNFT leaf |
| Transfer | `transferV2` | Change cNFT owner |
| Burn | `burnV2` | Permanently destroy a cNFT |
| Update | `updateMetadataV2` | Modify cNFT metadata |
| Delegate | `delegate` | Approve/revoke leaf delegate |
| Freeze | `freezeV2` / `delegateAndFreezeV2` | Freeze a cNFT |
| Thaw | `thawV2` | Unfreeze a cNFT |
| Soulbound | `setNonTransferableV2` | Make permanently non-transferable |
| Set Collection | `setCollectionV2` | Set/change MPL-Core collection |
| Verify Creator | `verifyCreatorV2` | Verify a creator on a cNFT |
| Unverify Creator | `unverifyCreatorV2` | Remove creator verification |

## Program Addresses

| Program | Address |
|---------|---------|
| MPL-Bubblegum V2 | `BGUMAp9Gq7iTEuizy4pqaxsTyUCBK68MDfK752saRPUY` |
| SPL Account Compression | `cmtDvXumGCrqC1Age74AVPhSRVXJMd8PJS91L8KbNCK` |
| SPL Noop | `noopb9bkMVfRPU8AsbpTUg8AQkHtKwMYZiFUjNRtMmV` |

## Dependencies

```json
{
  "dependencies": {
    "@metaplex-foundation/mpl-bubblegum": "^5.0.0",
    "@metaplex-foundation/umi": "^1.0.0",
    "@metaplex-foundation/umi-bundle-defaults": "^1.0.0"
  }
}
```

## Next Steps

- [Tree Creation](tree-creation.md) - Create your first Bubblegum tree
- [Minting](minting.md) - Mint compressed NFTs
- [DAS API](das-api.md) - Fetch and query cNFTs
