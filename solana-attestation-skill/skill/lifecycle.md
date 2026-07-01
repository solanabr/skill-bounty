# Attestation Lifecycle — Expire, Revoke, Rotate, Pause

SAS has a deliberately small lifecycle surface. Know what does **not** exist:

- ❌ No `updateAttestation` — attestation `data` is immutable after issue.
- ❌ No standalone `revoke` / `expire` instruction.
- ✅ Revocation = **closing** the attestation account.
- ✅ Expiry is set **once**, at issue time (`expiry`, `0` = never).
- ✅ Schema-level controls: pause, version, description, authorized signers.

## Expiry (set-and-forget)

`expiry` is an `i64` unix-seconds value chosen when you issue. After it passes,
verifiers must reject (`now >= expiry`). You cannot extend it — to "renew," you
**close and re-issue** with a new expiry. Default to a real expiry; permanent
credentials are an operational and compliance liability.

## Revoke = close

Closing the attestation account revokes it and **returns the rent to the payer**.
Because close emits an event, the instruction needs the event-authority PDA and
the program address:

```ts
import {
  getCloseAttestationInstruction,
  deriveEventAuthorityAddress,
  SOLANA_ATTESTATION_SERVICE_PROGRAM_ADDRESS,
} from "sas-lib";

const eventAuthority = await deriveEventAuthorityAddress();
const ix = await getCloseAttestationInstruction({
  payer,
  attestation: attestationPda,
  authority: hotSigner,          // an authorized signer of the credential
  credential: credentialPda,
  eventAuthority,
  attestationProgram: SOLANA_ATTESTATION_SERVICE_PROGRAM_ADDRESS,
});
```

For tokenized attestations use `getCloseTokenizedAttestationInstruction` (it also
burns/closes the Token-2022 member mint).

## Rotate (re-issue)

To change a subject's claim (e.g., bump tier, refresh after re-KYC):

1. `close` the old attestation (revokes + refunds rent).
2. `createAttestation` again with the new `data` / `expiry`.

Since the PDA is derived from `(credential, schema, nonce)`, the new attestation
takes the **same address** — verifiers need no migration.

## Schema-level controls

The credential **authority** can:

- `changeSchemaStatus` → set `is_paused`. **Pausing a schema invalidates all its
  attestations for verification** (the SDK verify path checks `is_paused`). This
  is your fleet-wide kill switch if a schema or signer is compromised.
- `changeSchemaVersion` / `changeSchemaDescription` → metadata; old attestations
  remain bound to the version they were issued under.
- `changeAuthorizedSigners` → rotate hot signers (e.g., after key exposure)
  without touching the cold admin authority.

## Operational playbook

| Situation | Action |
|---|---|
| Subject's status changed | `close` + re-issue (rotate) |
| Hot signer key leaked | `changeAuthorizedSigners` to drop it |
| Whole schema compromised / bad data | `changeSchemaStatus` → pause |
| Credential needs a fresh template | new Schema `version`, migrate issuance |
| Wind down a credential | `close` outstanding attestations (refunds rent) |

Trust & privacy implications of these choices → [privacy-and-trust.md](privacy-and-trust.md).
