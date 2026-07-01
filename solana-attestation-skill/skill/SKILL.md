---
name: solana-attestation
description: >-
  Build with the Solana Attestation Service (SAS) — on-chain credentials and
  verifiable claims. Use this skill when the user wants to issue, verify, revoke,
  or gate on attestations / credentials on Solana; design an attestation schema;
  add KYC-once / reusable identity, sybil-resistant airdrops, accredited-investor
  or RWA compliance gating, DAO reputation, or allowlist / region gating; tokenize
  a credential as a soulbound Token-2022 NFT; or verify an attestation on-chain
  from a Solana program. Triggers: "attestation", "SAS", "verifiable credential",
  "on-chain KYC", "sybil resistance", "proof of <thing>", "issuer/verifier",
  "soulbound credential", "Solana ID".
user-invocable: true
---

# Solana Attestation Service (SAS) Skill

> Production-grade guidance for issuing, verifying, and gating on **on-chain
> attestations** with the Solana Attestation Service. Targets `sas-lib@1.0.x`
> on the `@solana/kit` (web3.js v2) stack. Program is **native (Pinocchio)**,
> deployed at the **same address on mainnet-beta and devnet**.

## What SAS is (one paragraph)

SAS is the Solana Foundation's canonical credential layer: an **issuer** stands up
a **Credential** (their authority), defines one or more **Schemas** (claim
templates), and then issues **Attestations** (signed claims) about a subject
wallet. Anyone can read an attestation and **verify** it points to a credential
they trust. It is the on-chain primitive behind "KYC once, verify everywhere,"
sybil-resistant airdrops, RWA/accredited-investor gating, and portable DAO
reputation. **Permissionless:** anyone can issue, so verification is about
trusting *the issuer*, not just that an attestation exists.

## The mental model (read this first)

```
Credential (issuer authority)         seeds: ["credential", authority, name]
   └── Schema (claim template/layout)  seeds: ["schema", credential, name, version]
        └── Attestation (signed claim) seeds: ["attestation", credential, schema, nonce]
```

`nonce` is usually **the subject's wallet address**, so an attestation's PDA is
deterministic from `(credential, schema, user)` — that is what makes verification
a cheap derive-and-fetch. Full details in **[concepts.md](concepts.md)**.

## Route to the right file

Load only what the task needs (these files are progressive — don't read them all):

| If the user wants to… | Read |
|---|---|
| Understand the data model, PDAs, account layouts | **[concepts.md](concepts.md)** |
| Stand up an issuer: credential, schema design, issue claims | **[issuer.md](issuer.md)** |
| Verify an attestation (client **and** on-chain) and gate access | **[verifier.md](verifier.md)** |
| Revoke / expire / rotate / pause — the lifecycle | **[lifecycle.md](lifecycle.md)** |
| Make a credential a soulbound Token-2022 NFT | **[tokenized.md](tokenized.md)** |
| Decide what goes on-chain; trust & safety footguns | **[privacy-and-trust.md](privacy-and-trust.md)** |
| Map a real use case (airdrop, KYC, RWA, DAO) to SAS | **[patterns.md](patterns.md)** |
| Program ID, SDK, versions, official runnable examples, links | **[resources.md](resources.md)** |

## Non-negotiable rules (apply on every task)

1. **Never put PII on-chain.** Attestation `data` is public. Store hashes/flags
   on-chain, PII off-chain. See [privacy-and-trust.md](privacy-and-trust.md).
2. **Verify the issuer, not just existence.** Check the attestation's `credential`
   and `signer` against an issuer you trust. Anyone can mint a fake one.
3. **Reject paused schemas and expired attestations.** `schema.isPaused == true`
   or `now >= expiry` (and `expiry != 0`) means invalid. A bare "PDA exists" check
   is a bug.
4. **Wallet ≠ human.** Pair verification with a Sign-in-with-Solana signature so
   you know the connected wallet is actually the subject.
5. **Pin the SDK version.** The program is upgradeable and `sas-lib` is on 1.0.x.
   Pin `sas-lib`, test on **devnet** first (same program ID as mainnet).
6. **There is no update/revoke instruction.** Revocation = **closing** the
   attestation. Expiry is set once at issue time. See [lifecycle.md](lifecycle.md).

## Stack assumptions

- `sas-lib` (the published `@solana-foundation/solana-attestation-service` TS client)
- `@solana/kit` (web3.js v2), `@solana-program/token-2022` for tokenized flows
- Node ≥ 22, Solana CLI ≥ 2.2

When in doubt, mirror the official examples in
`examples/typescript/attestation-flow-guides/` (gill/kit × standard/tokenized) —
see [resources.md](resources.md).
