# Resources & Reference

## Program

- **Program ID:** `22zoJMtdu4tQc2PzL74ZUT7FrwgB1Udec8DdW4yw4BdG`
- **Same address on mainnet-beta and devnet.** Upgradeable (owner
  `BPFLoaderUpgradeable...`). Always rehearse on devnet — it's the identical
  program.
- **Native program**, built on **Pinocchio** (`#![no_std]`), IDL via **Shank**,
  TS clients via **Codama**. Not Anchor — don't expect `@coral-xyz/anchor`
  ergonomics. It mimics Anchor only for event CPI (`__event_authority` PDA +
  `anchor:event` tag).

## SDK / packages

- **`sas-lib`** — the published TypeScript client (from
  `clients/typescript` in the monorepo). Pin a known version (1.0.x line).
  `npm install sas-lib`.
- Stack: **`@solana/kit`** (web3.js v2), **`@solana-program/token-2022`** and
  `@solana-program/compute-budget` for tokenized flows.
- Requirements: **Node ≥ 22**, **Solana CLI ≥ 2.2**.

## Official sources (prefer these over blogs)

- Docs: https://attest.solana.com/docs (guides under `/docs/guides/ts/...`)
- Monorepo: https://github.com/solana-foundation/solana-attestation-service
  (Rust program + TS client + examples)
- Announcement / partners / use cases: https://solana.com/news/solana-attestation-service

## Canonical runnable examples

In the monorepo: `examples/typescript/attestation-flow-guides/` — four demos:

- `src/kit/sas-standard-kit-demo.ts` — standard flow on `@solana/kit`
- `src/kit/sas-tokenized-kit-demo.ts` — tokenized (Token-2022) flow
- `gill` variants of both

These are the most reliable starting point; when `sas-lib` arg shapes drift
between versions, **diff against these** rather than trusting older snippets.

## Source files worth reading directly

When you need exact account offsets (e.g., to write an on-chain verifier):

- `program/src/lib.rs` — program id, instruction dispatch
- `program/src/state/credential.rs` / `schema.rs` / `attestation.rs` — account
  layouts (the source of truth for byte offsets)
- `clients/typescript/src/pdas.ts` — PDA derivations (and the 32-byte name
  truncation note)

## Key SDK exports (quick map)

| Task | Exports |
|---|---|
| PDAs | `deriveCredentialPda`, `deriveSchemaPda`, `deriveAttestationPda`, `deriveEventAuthorityAddress`, `deriveSchemaMintPda`, `deriveAttestationMintPda`, `deriveSasAuthorityAddress` |
| Create | `getCreateCredentialInstruction`, `getCreateSchemaInstruction`, `getCreateAttestationInstruction`, `getCreateTokenizedAttestationInstruction`, `getTokenizeSchemaInstruction` |
| Read/serialize | `fetchSchema`, `fetchAttestation`, `serializeAttestationData`, `deserializeAttestationData` |
| Lifecycle | `getCloseAttestationInstruction`, `getCloseTokenizedAttestationInstruction`, `changeAuthorizedSigners`, `changeSchemaStatus`, `changeSchemaVersion`, `changeSchemaDescription` |
| Constants | `SOLANA_ATTESTATION_SERVICE_PROGRAM_ADDRESS` |

> There is **no** `updateAttestation` and **no** standalone `revoke`/`expire` —
> revoke by closing; expiry is set at issue. (See [lifecycle.md](lifecycle.md).)

## Known integrators (for context / trust models)

Civic, Solid, **Solana ID**, Trusta Labs, Wecan, Polyflow, Range, RNS.ID,
**Sumsub**, Honeycomb Protocol. Use cases: KYC reuse, sybil resistance, RWA
accreditation, DAO reputation.

## Verify before trusting

Facts here were verified against source / npm / live RPC as of mid-2026, but the
program is upgradeable and `sas-lib` is pre-stable on the 1.0.x line. Re-confirm
the program ID, package version, and arg shapes against the official repo before a
mainnet deploy.
