# Reference scripts

Lean, dependency-light reference utilities the skill points to. They are *reference implementations* — read them, adapt them, and always dry-run against a fork before touching mainnet value.

```bash
cd scripts
npm install          # @solana/web3.js, @solana/spl-token, @noble/hashes, tsx
npm run typecheck    # tsc --noEmit
```

## snapshot-holders.ts — slot-pinned holder snapshot
```bash
npx tsx snapshot-holders.ts \
  --mint <MINT> --rpc <RPC_URL> \
  --program auto \
  --exclude <ISSUER,TREASURY,POOL> \
  --min 1 --out artifacts/
```
Outputs `snapshot-*.json` + `holders-*.csv` and prints the pinned slot and a `sha256` to record in your manifest and on-chain memo. Output goes to the git-ignored `artifacts/` dir — holder data is cap-table-sensitive.

## build-merkle.ts — Merkle claim payload
```bash
# pro-rata: split a pool by held balance from a snapshot
npx tsx build-merkle.ts --snapshot artifacts/snapshot-XXXX.json --pool 1000000000 --out artifacts/

# explicit allocations: [{ "claimant": "<pk>", "amount": "<baseUnits>" }]
npx tsx build-merkle.ts --allocations alloc.json --out artifacts/
```
Outputs `{ root, total, leaves[], proofs{} }`. **Confirm the hashing convention matches your deployed claim program and verify a sample proof on a fork before publishing the root.**

> These utilities never move funds. Distribution execution (signing/sending) belongs behind your multisig and a successful Surfpool dry-run — see [`skill/distributions.md`](../skill/distributions.md).
