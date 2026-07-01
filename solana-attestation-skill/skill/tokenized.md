# Tokenized Attestations (Soulbound Token-2022)

A tokenized attestation is the **same attestation, plus** a non-transferable
Token-2022 NFT representing it. Use it only when you need the credential to be
**visible in wallets/explorers** or **indexable by existing SPL tooling**.
Otherwise issue a standard attestation — tokenizing costs more rent and more
steps.

## What gets created

Two extra PDAs on top of the normal Credential → Schema → Attestation:

- **Schema Mint** — `["schemaMint", schema]`, a Token-2022 **group** (created once
  per schema).
- **Attestation Mint** — `["attestationMint", attestation]`, a **group member**,
  supply 1, minted to the subject's Token-2022 **ATA**.

A program-controlled PDA `["sas"]` (the "SAS authority") holds the mint/close/
permanent-delegate authorities. The mint uses these Token-2022 extensions:

`NonTransferable` (soulbound), `PermanentDelegate`, `MintCloseAuthority`,
`MetadataPointer` + `TokenMetadata` (with `additionalMetadata` keys `attestation`
and `schema` pointing back to the PDAs), and `GroupMemberPointer` +
`TokenGroupMember`.

**Why:** soulbound so it can't be sold/transferred; `additionalMetadata`
cryptographically ties the token back to the on-chain attestation/schema, so
tooling can trust the NFT without re-reading the SAS account.

## Flow (two phases)

### Phase 1 — tokenize the schema (once)

```ts
import { getTokenizeSchemaInstruction, deriveSchemaMintPda, deriveSasAuthorityAddress } from "sas-lib";
import { TOKEN_2022_PROGRAM_ADDRESS } from "@solana-program/token-2022";

const [schemaMint] = await deriveSchemaMintPda({ schema: schemaPda });
const [sasPda] = await deriveSasAuthorityAddress();

const ix = getTokenizeSchemaInstruction({
  payer, authority: issuer, credential: credentialPda, schema: schemaPda,
  mint: schemaMint, sasPda, tokenProgram: TOKEN_2022_PROGRAM_ADDRESS,
});
```

### Phase 2 — issue a tokenized attestation (per subject)

```ts
import {
  getCreateTokenizedAttestationInstruction,
  deriveAttestationPda, deriveAttestationMintPda, deriveSasAuthorityAddress,
  serializeAttestationData, fetchSchema,
} from "sas-lib";
import { TOKEN_2022_PROGRAM_ADDRESS, getMintSize, /* extension types */ } from "@solana-program/token-2022";

const [attestationPda] = await deriveAttestationPda({ credential: credentialPda, schema: schemaPda, nonce: subject });
const [attestationMint] = await deriveAttestationMintPda({ attestation: attestationPda });
const [sasPda] = await deriveSasAuthorityAddress();
const schema = await fetchSchema(rpc, schemaPda);

// Token-2022 mints are sized by their extension set — precompute it.
const mintSize = getMintSize([ /* GroupMemberPointer, NonTransferable, MetadataPointer,
  PermanentDelegate, MintCloseAuthority, TokenMetadata, TokenGroupMember */ ]);

const ix = await getCreateTokenizedAttestationInstruction({
  payer, authority: hotSigner,
  credential: credentialPda, schema: schemaPda, attestation: attestationPda,
  schemaMint, attestationMint, sasPda, recipient: subject,
  tokenProgram: TOKEN_2022_PROGRAM_ADDRESS,
  mintAccountSpace: mintSize,
  nonce: subject,
  expiry: Math.floor(Date.now() / 1000) + 365 * 24 * 3600,
  data: serializeAttestationData(schema.data, { /* flags/hashes per schema */ }),
});
```

> The exact extension list and arg names are verbose and order-sensitive. Mirror
> `examples/typescript/attestation-flow-guides/src/kit/sas-tokenized-kit-demo.ts`
> exactly (see [resources.md](resources.md)) rather than reconstructing from
> memory — this is the part most likely to drift between `sas-lib` versions.

## Verifying a tokenized attestation

Two valid paths:

- **SAS account path** — same as [verifier.md](verifier.md) (derive attestation
  PDA, read it). Most robust.
- **Token path** — fetch the attestation mint, confirm
  `TokenGroupMember.group == schemaMint`, and that
  `TokenMetadata.additionalMetadata` `attestation`/`schema` match the derived
  PDAs (`verifyTokenAttestation` in the tokenized demo). Lets you trust the NFT
  without re-reading the SAS account.

## Close

Use `getCloseTokenizedAttestationInstruction` — it revokes the attestation and
closes the Token-2022 member mint, refunding rent to the payer.

## Cost note

Tokenized costs materially more than standard: you pay rent for the schema mint
(once) and, per subject, the attestation mint (with several extensions) + the
recipient's ATA. Compute exact rent at runtime with
`getMinimumBalanceForRentExemption` — don't hardcode. If you don't need wallet
visibility, **don't tokenize.**
