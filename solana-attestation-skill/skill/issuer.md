# Issuer Playbook — Credential, Schema, Attestation

You are the issuer. Three steps: create a **Credential**, define a **Schema**,
then **issue Attestations**. All snippets use `sas-lib` on `@solana/kit`. For a
full runnable program, adapt the official `attestation-flow-guides` examples
([resources.md](resources.md)).

## 0. Roles, decided up front

- **authority (admin):** owns the credential, changes signers/schema metadata.
  Keep cold. Rarely signs.
- **authorized signer(s):** the hot key(s) that issue attestations day-to-day.
- **payer:** funds rent + fees. Often the issuer sponsoring users (gasless-ish UX
  for the subject).

Separating these is the whole point — design for it from day one.

## 1. Create a Credential

```ts
import { deriveCredentialPda, getCreateCredentialInstruction } from "sas-lib";

const [credentialPda] = await deriveCredentialPda({
  authority: issuer.address,
  name: "ACME-KYC",            // short + unique in first 32 bytes
});

const ix = getCreateCredentialInstruction({
  payer,
  credential: credentialPda,
  authority: issuer,            // signer; becomes admin
  name: "ACME-KYC",
  signers: [hotSigner.address], // initial authorized signers
});
// → send ix with your standard @solana/kit build-sign-send flow
```

## 2. Design & create a Schema

**Schema design is the most important decision** and the place most attestations
leak PII. Rules:

- Put **flags and hashes**, not personal data. `is_kyc_verified: bool`,
  `tier: u8`, `kyc_hash: VecU8` (hash of the off-chain record) — never name/DOB.
- Field count in `fieldNames` **must equal** `layout.length`.
- Keep it minimal; you can ship a new `version` later, but old attestations stay
  on the old schema.

```ts
import { deriveSchemaPda, getCreateSchemaInstruction } from "sas-lib";

// Example privacy-safe schema: verified flag + tier + off-chain record hash
// layout bytes: Bool=10, U8=0, VecU8=13
const [schemaPda] = await deriveSchemaPda({
  credential: credentialPda,
  name: "kyc-basic",
  version: 1,
});

const ix = getCreateSchemaInstruction({
  payer,
  authority: issuer,
  credential: credentialPda,
  name: "kyc-basic",
  description: "KYC pass flag + tier + off-chain record hash",
  fieldNames: ["is_verified", "tier", "record_hash"],
  layout: Buffer.from([10, 0, 13]), // Bool, U8, VecU8
  schema: schemaPda,
});
```

> See [concepts.md](concepts.md) for the full `SchemaDataTypes` byte table.

## 3. Issue an Attestation

Do the real identity check **off-chain** first (your KYC provider, your rules).
Only after it passes do you write the on-chain flag.

```ts
import {
  deriveAttestationPda,
  getCreateAttestationInstruction,
  serializeAttestationData,
  fetchSchema,
} from "sas-lib";

const subject = userWallet.address;          // nonce = subject wallet (standard)
const [attestationPda] = await deriveAttestationPda({
  credential: credentialPda,
  schema: schemaPda,
  nonce: subject,
});

const schema = await fetchSchema(rpc, schemaPda);
const ix = await getCreateAttestationInstruction({
  payer,
  authority: hotSigner,                       // MUST be an authorized signer
  credential: credentialPda,
  schema: schemaPda,
  attestation: attestationPda,
  nonce: subject,
  expiry: Math.floor(Date.now() / 1000) + 365 * 24 * 3600, // i64 secs; 0 = never
  data: serializeAttestationData(schema.data, {
    is_verified: true,
    tier: 2,
    record_hash: [...hashBytes],              // hash of off-chain KYC record
  }),
});
```

### Issuer checklist

- [ ] Off-chain verification passed before issuing.
- [ ] `data` contains **no PII** — only flags/hashes.
- [ ] `authority` on `getCreateAttestationInstruction` is an **authorized signer**.
- [ ] `expiry` set deliberately (credentials that never expire are a liability).
- [ ] `nonce` = subject wallet, unless you intentionally allow multiples.
- [ ] Tested on **devnet** (same program ID) before mainnet.

## Choosing tokenized vs standard

Issue a **standard** attestation by default. Choose **tokenized** only if you need
the credential visible as a soulbound NFT in wallets/explorers or indexable by
existing SPL tooling — it costs more rent and more steps. See
[tokenized.md](tokenized.md).

Next: how others verify what you issued → [verifier.md](verifier.md).
