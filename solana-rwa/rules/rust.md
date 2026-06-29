---
globs:
  - "**/*.rs"
exclude:
  - "**/target/**"
---

# Rust Standards for RWA Programs (transfer-hook & distributor)

Applies to transfer-hook programs, claim/distributor programs, and any on-chain RWA logic. Builds on `solana-dev → security.md`; these are the RWA-specific musts.

## Safety
- **Never `unwrap()`/`expect()`/`panic!` in program code.** Propagate with `?` into typed errors. (`unwrap()` is fine in tests.)
- **Checked arithmetic only** for balances/amounts: `checked_add/sub/mul` or `saturating_*`; an overflow in a distributor is lost or duplicated funds.
- **Validate every account**: owner, signer, expected PDA (`seeds` + `bump`), and that the mint/token-program match what you expect. Don't trust a passed account's contents.

## Transfer hooks
- Implement the **SPL Transfer Hook interface** exactly; return the interface's errors so Token-2022 aborts the transfer correctly.
- Keep `Execute` **minimal and CU-cheap** — it runs on every transfer, including inside batched distributions. No heavy loops, no unbounded account scans.
- Resolve gating from a **registry account/PDA**, never hard-coded pubkeys (which would force a redeploy per allowlist change).
- Publish/maintain the `ExtraAccountMetaList` PDA so clients can resolve the extra accounts a transfer must pass.

## Distributor / claim programs
- **`ClaimStatus` PDA** (`seeds = ["claim", distributor, claimant]`) gates double-claims; create it atomically with the payout.
- Recompute the **leaf** on-chain and verify the proof against the stored `root`; match the off-chain hashing convention (leaf prefix, sorted pairs, keccak) byte-for-byte.
- Treasury is a **PDA-owned ATA**; transfer out only by signing with PDA seeds after a verified claim/clawback.
- Always include a **clawback/reclaim** path gated by `clawback_start_ts` and a fixed `clawback_receiver`.

## PDAs & authorities
- Derive PDAs deterministically; store and check `bump`.
- High-trust authorities (freeze, permanent delegate, distributor admin) should be **multisig** pubkeys — design the program to accept that, don't assume a single signer.

## Testing
- LiteSVM/Mollusk unit tests for hook approve/deny, claim/double-claim, clawback, and proof verification.
- Fork-test (Surfpool) a real distribution before mainnet.
- **Two-strike rule**: a test failing twice on the same issue → STOP and ask.
