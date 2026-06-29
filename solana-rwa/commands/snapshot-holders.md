---
description: "Build a slot-pinned holder snapshot of a mint (legacy SPL or Token-2022), with exclusions and deterministic export"
---

You are producing a **reproducible holder snapshot** for a distribution. Reference [holder-snapshot.md](../skill/holder-snapshot.md).

## Inputs to confirm with the user
- **Mint** address.
- **Token program**: Token-2022 (default for RWA) or legacy SPL — verify by inspecting the mint.
- **RPC**: must support paginated `getProgramAccounts` or DAS `getTokenAccounts` for large mints (Helius/Triton).
- **Exclusions**: issuer/mint authority, treasury, known pools/escrows/lockers — gather these explicitly.
- **Min balance** threshold (default: drop zero/dust).

## Procedure
1. **Detect the token program** if not given: `getAccountInfo(mint).owner` → legacy vs Token-2022. Don't guess.
2. **Read accounts** filtered by `memcmp { offset: 0, bytes: mint }` at `finalized` with `withContext: true`; capture `context.slot` as the pinned slot. For large mints, use a DAS/paginating endpoint instead of one gPA call.
3. **Decode** with the extension-aware unpacker (`unpackAccount`) to get `owner` + `amount`.
4. **Apply exclusions** (issuer/treasury/pools) and the min-balance filter. For a hooked mint, **flag** frozen/non-allowlisted holders (they can't receive a push) rather than silently dropping.
5. **Sort by owner** for a byte-stable file; compute totals.
6. **Export** `snapshot.json` (full provenance: mint, slot, tokenProgram, exclusions, holders) and `holders.csv`. **`sha256` the file** and print the hash — it goes in the manifest + on-chain memo.
7. **Report**: holder count, total held, pinned slot, file hash, and any flagged/excluded accounts.

You can run the reference utility directly:
```bash
npx tsx scripts/snapshot-holders.ts --mint <MINT> --rpc <URL> \
  --program token2022 --exclude <ISSUER,TREASURY> --out artifacts/
```

## Guardrails
- Snapshot at `finalized` only (reorg safety).
- Never commit the output (it's cap-table-sensitive; `.gitignore` already blocks it).
- If the result is suspiciously small/empty, the token program id is probably wrong — stop and re-check.
