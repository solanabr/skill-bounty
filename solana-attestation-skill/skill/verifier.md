# Verifier Playbook — Check & Gate on Attestations

Verification answers: **"does this wallet hold a valid, non-expired attestation
from an issuer I trust, under the schema I expect?"** Existence alone is not
enough — anyone can issue.

## The verification invariant (memorize this)

A valid attestation must satisfy **all** of:

1. The attestation PDA exists and is owned by the SAS program.
2. Its `credential` is an issuer **you trust** (compare to a hardcoded/allowlisted
   credential pubkey).
3. Its `schema` is the one you expect (and `schema.is_paused == false`).
4. Not expired: `expiry == 0` OR `now < expiry`.
5. (For real users) the connected wallet **proved** it controls `nonce` via a
   Sign-in-with-Solana signature.

Skipping #2 or #3 is the classic exploit: a fake credential issuing
"is_verified = true" to itself.

## Client-side verification (recommended default)

```ts
import {
  deriveAttestationPda,
  fetchAttestation,
  fetchSchema,
  deserializeAttestationData,
} from "sas-lib";

async function verify(rpc, {
  trustedCredentialPda,   // the issuer YOU trust
  schemaPda,
  userAddress,            // also the nonce
}) {
  const schema = await fetchSchema(rpc, schemaPda);
  if (schema.data.isPaused) return { ok: false, reason: "schema paused" };
  if (schema.data.credential !== trustedCredentialPda)
    return { ok: false, reason: "schema not under trusted credential" };

  const [attPda] = await deriveAttestationPda({
    credential: trustedCredentialPda,
    schema: schemaPda,
    nonce: userAddress,
  });

  let att;
  try {
    att = await fetchAttestation(rpc, attPda);   // throws if missing
  } catch {
    return { ok: false, reason: "no attestation" };
  }

  const now = BigInt(Math.floor(Date.now() / 1000));
  if (att.data.expiry !== 0n && now >= att.data.expiry)
    return { ok: false, reason: "expired" };

  const fields = deserializeAttestationData(schema.data, att.data.data as Uint8Array);
  return { ok: true, fields };   // gate access on fields, e.g. fields.is_verified
}
```

> Always pass a **known `trustedCredentialPda`** and cross-check
> `schema.credential` against it. Do not derive trust from the attestation itself.

## On-chain verification (program-side gating)

There is **no SAS `verify` instruction and no official CPI helper.** The supported
pattern is **derive-and-read** inside your own program:

1. Re-derive the attestation PDA with seeds
   `["attestation", credential, schema, nonce]` and program id
   `22zoJMtdu4tQc2PzL74ZUT7FrwgB1Udec8DdW4yw4BdG`.
2. Require that account as an instruction input and assert
   `account.owner == SAS_PROGRAM_ID`.
3. Check the 1-byte discriminator, then parse `credential`, `schema`, `expiry`,
   and `data` from the layout in `program/src/state/attestation.rs`.
4. Assert `credential == YOUR_TRUSTED_CREDENTIAL` and `now < expiry` (or
   `expiry == 0`).

Sketch (Anchor consumer; works the same in native — it's just account parsing):

```rust
// Pass the attestation account; do NOT trust it blindly.
let acc = &ctx.accounts.attestation;
require_keys_eq!(*acc.owner, sas_program_id, MyErr::WrongOwner);

let data = acc.try_borrow_data()?;
require!(data[0] == ATTESTATION_DISCRIMINATOR, MyErr::BadDiscriminator);

// Parse per program/src/state/attestation.rs (offsets after the 1-byte tag):
// nonce(32) credential(32) schema(32) data(vec) signer(32) expiry(i64) token_account(32)
let credential = Pubkey::new_from_array(data[33..65].try_into().unwrap());
require_keys_eq!(credential, TRUSTED_CREDENTIAL, MyErr::UntrustedIssuer);

// Re-derive the PDA from (credential, schema, nonce=signer-wallet) and compare to
// the passed account key, so a caller can't substitute a different attestation.
```

> **Honest caveat:** the Solana Foundation repo ships TS examples but (as of this
> writing) **no first-party Rust verify example**. The derive-and-read approach is
> the intended mechanism, but treat your Rust against the live
> `attestation.rs` layout and **test on devnet** before trusting it in production.
> Confirm field offsets directly in the source — see [resources.md](resources.md).

## Tokenized verification

If you issued tokenized attestations, you can verify via the Token-2022 mint
instead: fetch the attestation mint, confirm `TokenGroupMember.group ==
schemaMint`, and that `TokenMetadata.additionalMetadata` `attestation`/`schema`
match the derived PDAs. See [tokenized.md](tokenized.md).

## Gating recipes

Concrete flows (airdrop claim gate, accredited-investor gate, region gate) are in
[patterns.md](patterns.md).
