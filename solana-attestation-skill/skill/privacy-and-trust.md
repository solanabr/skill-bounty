# Privacy & Trust — The Footguns

SAS is powerful and **permissionless**, which means most mistakes here are
security or compliance mistakes, not bugs. Treat this file as a checklist before
shipping.

## Privacy: the data is public

> Official guidance, verbatim: *"Because attestations are on-chain, the data can
> be read by anyone. Do not store personal identifiable or other sensitive
> information directly on chain."*

SAS is "private by default" only in the sense that **you choose what to put
on-chain** — there is no on-chain encryption. The account `data` is world-readable
forever.

**The pattern:**

1. Do KYC/PII collection and checks **off-chain** (your provider: Sumsub, Civic,
   etc.).
2. Put only **non-sensitive flags or hashes** on-chain:
   `is_verified: bool`, `tier: u8`, `region_allowed: bool`,
   `record_hash: VecU8` (hash of the off-chain record).
3. Bind to the subject via the `nonce` field (wallet address or an off-chain id).
4. Reveal details off-chain through **selective disclosure** when needed.

**Never on-chain:** name, DOB, document numbers, email, address, raw biometrics,
or anything that re-identifies a person. If a hash could be brute-forced (small
input space like a birth date), salt it.

## Trust: anyone can issue

Anyone can create a credential and a schema and attest *anything* — including a
fake credential that attests "is_verified = true" about itself. Therefore:

- **Verification trusts the issuer, not the attestation.** Always compare the
  attestation's `credential` (and ideally `signer`) to an issuer you explicitly
  trust (hardcoded or allowlisted). See [verifier.md](verifier.md).
- Maintain an allowlist of credential pubkeys you accept, per use case.
- For high-stakes gating, also check the `signer` was authorized.

## Wallet ≠ human

An attestation proves something about a `nonce` (usually a wallet), not that the
person clicking your button controls it. Pair verification with **Sign-in-with-
Solana**: have the wallet sign a challenge so you know the connected user is the
subject. Without this, attestations are replayable across sessions/users.

## Key management

- Keep the **credential authority (admin) cold.** It can change signers and pause
  schemas — compromise = full issuer takeover.
- Use **hot authorized signers** for day-to-day issuance; rotate via
  `changeAuthorizedSigners` the moment one is suspect.
- Have a **pause runbook**: `changeSchemaStatus` is your fleet-wide kill switch
  if a signer or schema is compromised ([lifecycle.md](lifecycle.md)).

## Other footguns

- **PDA name truncation:** only the first 32 bytes of credential/schema `name`
  derive the PDA. Long names with a common prefix collide. Keep names short and
  unique up front.
- **`is_paused` is real:** a "does the PDA exist?" check passes for paused/expired
  attestations. Always check `is_paused` and `expiry`.
- **No data updates:** rotate via close + re-issue; design schemas so you rarely
  need to.
- **Upgradeable program:** SAS is deployed under BPFLoaderUpgradeable, so behavior
  can change across upgrades. **Pin `sas-lib`** and re-test on devnet after
  upgrades.
- **Devnet == mainnet program ID:** the same address serves both clusters. Always
  rehearse on devnet first; it's the identical program.

## Compliance framing (not legal advice)

SAS lets you prove *that* a check happened without exposing *what* was checked.
That's the compliance win — but the legal obligations (who can be KYC'd, data
retention of the off-chain record, jurisdictional rules) live in your off-chain
process. If the task touches regulated activity, route the user to the
`crypto-legal-skill` for jurisdiction-specific guidance and keep this skill to the
on-chain mechanics.
