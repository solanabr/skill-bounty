# Holder Snapshots

A distribution is only as correct as its snapshot. The goal: a **deterministic, slot-pinned** map of `owner → balance` for a mint, reproducible by anyone, with the issuer/treasury/contracts and zero balances excluded.

> **Pin the slot.** "Who holds the token" changes every block. A snapshot must reference a single finalized slot so it can be reproduced and audited. Never snapshot at "now" without recording the slot.

---

## Two retrieval paths

| Path | Use when | Why |
|------|----------|-----|
| **DAS `getTokenAccounts` by mint** (Helius/Triton) | Production, large mints (>10k accounts) | Server-side pagination, fast, won't time out |
| **`getProgramAccounts` + memcmp** | Self-hosted RPC, smaller mints, full control | No third party, but must paginate/limit yourself |

Both must filter on the **correct token program** — legacy SPL vs Token-2022 ATAs live under different programs and are derived differently. For an RWA, it is almost always Token-2022.

---

## getProgramAccounts approach (with slot pinning)

Token account layout: `mint` at offset 0 (32 bytes), `owner` at offset 32, `amount` (u64 LE) at offset 64. Filter by mint via `memcmp`. For **legacy** you can also pin `dataSize: 165`; for **Token-2022** you cannot (extensions change the size), so filter on mint + program only and decode with the extension-aware unpacker.

```typescript
import { Connection, PublicKey } from "@solana/web3.js";
import { unpackAccount, TOKEN_2022_PROGRAM_ID } from "@solana/spl-token";

export interface Holder { owner: string; amount: bigint; account: string; }
export interface Snapshot {
  mint: string; slot: number; tokenProgram: string;
  takenAt: string; totalHolders: number; totalSupplyHeld: string;
  holders: Holder[];
}

export async function snapshotHolders(
  connection: Connection,
  mint: PublicKey,
  opts: { tokenProgram?: PublicKey; exclude?: Set<string>; minAmount?: bigint } = {},
): Promise<Snapshot> {
  const tokenProgram = opts.tokenProgram ?? TOKEN_2022_PROGRAM_ID;
  const exclude = opts.exclude ?? new Set<string>();
  const minAmount = opts.minAmount ?? 1n;

  // withContext gives us the slot the read was served at → that is the pinned slot.
  const res = await connection.getProgramAccounts(tokenProgram, {
    commitment: "finalized",
    withContext: true,
    filters: [{ memcmp: { offset: 0, bytes: mint.toBase58() } }],
  });
  const slot = res.context.slot;

  const holders: Holder[] = [];
  let totalHeld = 0n;
  for (const { pubkey, account } of res.value) {
    // Extension-aware decode (works for legacy and Token-2022)
    const decoded = unpackAccount(pubkey, account, tokenProgram);
    const owner = decoded.owner.toBase58();
    if (decoded.amount < minAmount) continue;     // drop dust / empty ATAs
    if (exclude.has(owner)) continue;             // drop issuer/treasury/contracts
    holders.push({ owner, amount: decoded.amount, account: pubkey.toBase58() });
    totalHeld += decoded.amount;
  }

  // Deterministic ordering → reproducible file hash
  holders.sort((a, b) => (a.owner < b.owner ? -1 : a.owner > b.owner ? 1 : 0));

  return {
    mint: mint.toBase58(), slot, tokenProgram: tokenProgram.toBase58(),
    takenAt: new Date().toISOString(), totalHolders: holders.length,
    totalSupplyHeld: totalHeld.toString(), holders,
  };
}
```

A runnable CLI version with CSV export ships at [`scripts/snapshot-holders.ts`](../scripts/snapshot-holders.ts).

---

## Exclusions — get this right or you over/under-pay

Always exclude from a distribution snapshot (configurable, but be explicit):

- **Issuer / mint authority / treasury** — paying yourself inflates the denominator and wastes funds.
- **Known program/escrow accounts** — DEX pools, lending markets, vesting/lockers, the distributor's own treasury. Tokens parked in a pool are owned by the pool program, not the end investor; decide policy deliberately (often you distribute to the *underlying* LPs off-chain, or exclude and handle separately).
- **Zero / dust balances** — empty ATAs are owners with `amount = 0`; filter with `minAmount`.
- **Frozen / non-allowlisted accounts** (hooked mints) — they *cannot receive* a push transfer. Either resolve them before the run or route them to a claim distributor with a deadline. Flag, don't silently drop.

Record the exclusion set *inside* the snapshot file so the run is auditable.

---

## Reproducibility & integrity

- **Pin the slot** (captured above from `res.context.slot`). To reproduce later, an archival/history RPC is required — most RPCs prune state, so persist the snapshot file as the source of truth.
- **Sort deterministically** (by owner) so the serialized file is byte-stable.
- **Hash the file** (`sha256`) and record the hash in your distribution manifest and on-chain memo (see [receipts-audit.md](receipts-audit.md)). Anyone can re-derive and verify.
- **Pro-rata math**: compute each holder's share from `amount / totalSupplyHeld` using integer math at the payout token's precision; allocate the rounding remainder deterministically (e.g. to the largest holder, or burn it) and assert `Σ payouts == pool`.

```typescript
// Integer pro-rata: distribute `pool` (in payout-token base units) by held balance.
export function proRata(holders: Holder[], totalHeld: bigint, pool: bigint) {
  let allocated = 0n;
  const rows = holders.map(h => {
    const amt = (h.amount * pool) / totalHeld;   // floor
    allocated += amt;
    return { owner: h.owner, amount: amt };
  });
  let remainder = pool - allocated;              // assign leftover deterministically
  if (remainder > 0n && rows.length) rows[0].amount += remainder; // largest after sort-by-amount
  return rows;
}
```

> For pro-rata, sort by **amount desc** before assigning the remainder so the leftover lands on the largest holder predictably; keep the **owner-sorted** copy for the file hash. Always assert the sum equals the pool before sending anything.

---

## Pitfalls

- Wrong token program id → empty or wrong result (Token-2022 ATAs aren't found under the legacy program).
- Single unpaginated `getProgramAccounts` on a huge mint → RPC timeout / truncation. Use a DAS endpoint or a paginating provider.
- Snapshotting at `processed`/`confirmed` then a reorg changes the set → use `finalized`.
- Forgetting that pool/escrow-held tokens aren't held by end investors → distribution goes to a contract that can't use it.
- Treating UI amounts as integers → always work in base units (`bigint`), convert for display only.

## Resources
- `getProgramAccounts` filters: https://solana.com/docs/rpc/http/getprogramaccounts
- Helius DAS `getTokenAccounts`: https://www.helius.dev/docs/das-api
- `@solana/spl-token` `unpackAccount`: https://github.com/solana-program/token-2022
