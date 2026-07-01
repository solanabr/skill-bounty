---
description: Scaffold an SAS issuer — credential + a privacy-safe schema — and issue a first attestation on devnet.
---

Set up a Solana Attestation Service issuer end to end.

1. Read `skill/issuer.md` and `skill/privacy-and-trust.md`.
2. Ask the user for: the credential name, the use case (KYC / airdrop / RWA /
   region / DAO / allowlist), and whether attestations should be tokenized.
3. From the use case, design a **privacy-safe schema** (flags + hashes only — no
   PII) using the `patterns.md` recipe; confirm the `fieldNames`/`layout` with the
   user before creating anything.
4. First, walk the user through creating and funding a **throwaway devnet
   keypair** (never a real-funds key). Then write the flow from the `issuer.md`
   snippets and the official `attestation-flow-guides` examples
   (`resources.md`): create the credential, create the schema, and issue one test
   attestation **on devnet**. Keep payer/authority/signer separable.
5. Print the credential PDA, schema PDA, and attestation PDA, and show the user
   how a verifier would gate on it (point to `skill/verifier.md`).

Never write PII into attestation data. Verify on devnet before suggesting mainnet.
