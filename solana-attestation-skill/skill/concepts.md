# SAS Concepts & Data Model

The three core accounts are all **PDAs owned by the SAS program**
(`22zoJMtdu4tQc2PzL74ZUT7FrwgB1Udec8DdW4yw4BdG`). Each on-chain account begins
with a 1-byte discriminator, then Borsh-style fields.

## Credential — the issuer authority

**PDA seeds:** `["credential", authority, name]`

```
authority:          Pubkey          // admin of the credential
name:               Vec<u8>         // UTF-8, length-prefixed (u32)
authorized_signers: Vec<Pubkey>     // who may sign / issue attestations
```

The `authority` is the admin (can change authorized signers, schema metadata).
Issuing an attestation must be signed by one of `authorized_signers`. Separating
admin from signer lets you keep the admin key cold and rotate hot signers.

> **Footgun:** only the **first 32 bytes** of `name` are used in PDA derivation
> (seed length limit). Long names with a shared 32-byte prefix collide. Keep
> credential/schema names short and unique in their first 32 bytes.

## Schema — the claim template

**PDA seeds:** `["schema", credential, name, version (u8)]`

```
credential:  Pubkey
name:        Vec<u8>
description: Vec<u8>
layout:      Vec<u8>     // array of SchemaDataTypes enum bytes — the field TYPES
field_names: Vec<u8>     // serialized array of field-name strings
is_paused:   bool        // pausing invalidates this schema's attestations for verification
version:     u8          // defaults to 1
```

### The `layout` encoding

`layout` is a byte array; each byte is a `SchemaDataTypes` enum value. The program
**validates `data` against this layout on-chain** and rejects mismatches
(`InvalidSchema` if `field_names.len() != layout.len()`).

| Byte | Type | Byte | Type |
|---|---|---|---|
| 0–3 | U8, U16, U32, U64 | 13–16 | VecU8, VecU16, VecU32, VecU64 |
| 4 | U128 | 17 | VecU128 |
| 5–8 | I8, I16, I32, I64 | 18–21 | VecI8…VecI64 |
| 9 | I128 | 22 | VecI128 |
| 10 | Bool | 23 | VecBool |
| 11 | Char | 24 | VecChar |
| 12 | String | 25 | VecString |

**Example:** `layout = [12, 0, 12]` with `field_names = ["name","age","country"]`
= `String, U8, String`. (Don't put real names/ages on-chain — see
[privacy-and-trust.md](privacy-and-trust.md). This is the canonical demo schema.)

## Attestation — the signed claim

**PDA seeds:** `["attestation", credential, schema, nonce]`

```
nonce:         Pubkey   // random pubkey OR (usually) the SUBJECT'S wallet address
credential:    Pubkey
schema:        Pubkey
data:          Vec<u8>  // serialized per the schema layout; validated on-chain
signer:        Pubkey   // must be in credential.authorized_signers at issue time
expiry:        i64      // unix seconds; 0 = never expires
token_account: Pubkey   // Token-2022 ATA if tokenized, else default/zero
```

Using the **subject wallet as `nonce`** is the standard pattern: it makes the
attestation PDA deterministic from `(credential, schema, user)`, so a verifier
re-derives it without an index. Use a random nonce only when one subject can hold
multiple attestations of the same schema.

The program enforces two invariants at issue time:
1. `data` conforms exactly to the schema `layout` (offset walk must consume
   exactly `data.len()`).
2. `signer ∈ credential.authorized_signers`.

## Tokenized attestations (overlay)

Optionally, an attestation can be represented as a **non-transferable
(soulbound) Token-2022 NFT** so wallets/explorers/SPL tooling can display and
index it. This adds two PDAs:

- **Schema Mint** — `["schemaMint", schema]`, a Token-2022 **group**.
- **Attestation Mint** — `["attestationMint", attestation]`, a **group member**
  minted (supply 1) to the subject's Token-2022 ATA.

The mint carries Token-2022 extensions (`NonTransferable`, `PermanentDelegate`,
`MintCloseAuthority`, `MetadataPointer`/`TokenMetadata` with `additionalMetadata`
keys `attestation` + `schema`, `GroupMemberPointer`/`TokenGroupMember`). A
program PDA (`["sas"]`) holds the authorities. Full flow in
[tokenized.md](tokenized.md).

## How they relate

```
Issuer creates Credential
        → defines Schema(s) under it
        → an authorized signer issues Attestations (one per subject, nonce = wallet)
        → (optional) tokenize the schema once, then issue tokenized attestations
Verifier derives the Attestation PDA from (credential, schema, user) and reads it
```

Next: stand up an issuer in **[issuer.md](issuer.md)**, or verify/gate in
**[verifier.md](verifier.md)**.
