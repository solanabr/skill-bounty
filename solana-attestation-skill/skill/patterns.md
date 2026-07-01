# Integration Patterns — Map a Use Case to SAS

Each pattern = schema shape + who issues + how you gate. All keep PII off-chain
(see [privacy-and-trust.md](privacy-and-trust.md)).

## 1. Sybil-resistant airdrop / fair launch

**Goal:** one human, one claim — without doxxing anyone.

- **Schema** `proof-of-unique-human` → `is_unique: bool`, `method: u8`
  (1=KYC, 2=biometric, 3=social-graph), `expiry` ~90 days.
- **Issuer:** your project's credential, signed after an off-chain uniqueness
  check (a KYC/PoH provider). `nonce = claimant wallet`.
- **Gate:** in the claim path, derive the attestation PDA from
  `(yourCredential, schema, wallet)`, require it, check `is_unique`, not paused,
  not expired. Do this **on-chain** in the claim program so it can't be bypassed
  client-side ([verifier.md](verifier.md), on-chain section).
- **Why SAS:** the uniqueness proof is **portable** — other protocols can accept
  your credential, and your users don't re-KYC per airdrop.

## 2. KYC once, verify everywhere

**Goal:** users verify identity a single time, reuse across dApps.

- **Schema** `kyc-basic` → `is_verified: bool`, `tier: u8`, `record_hash: VecU8`.
- **Issuer:** a trusted KYC provider's credential (Sumsub/Civic-style). Subjects
  pay nothing if the issuer is `payer`.
- **Gate:** consuming dApps allowlist the provider's credential pubkey and check
  `is_verified` + `tier >= required`. Pair with Sign-in-with-Solana so the wallet
  is proven to be the subject.
- **Note:** this is the headline SAS use case; the trust decision is *which
  issuers you accept*.

## 3. Accredited investor / RWA compliance gating

**Goal:** only eligible wallets can touch a regulated pool/asset.

- **Schema** `accredited` → `is_accredited: bool`, `jurisdiction: u8`,
  `expiry` aligned to your re-attestation policy.
- **Issuer:** a licensed verifier's credential. Keep all financial docs off-chain;
  on-chain is a boolean + jurisdiction code.
- **Gate:** **on-chain** in the deposit/trade instruction — derive and read the
  attestation, assert `is_accredited` and `credential == trustedVerifier`.
  Off-chain gating is insufficient for regulated flows.
- Route legal specifics to `crypto-legal-skill`; SAS only carries the proof.

## 4. Region / sanctions gating

**Goal:** allow or block by jurisdiction without storing location.

- **Schema** `region` → `region_allowed: bool` (or `region_code: u8`),
  short `expiry`.
- **Issuer:** your compliance credential, set from an off-chain geo/sanctions
  check.
- **Gate:** check `region_allowed` at access time. Store a boolean, **not** the
  user's actual country, to minimize on-chain data.

## 5. DAO reputation / portable merit

**Goal:** portable contribution/voting credentials.

- **Schema** `contrib` → `role: u8`, `score: u16`, `season: u8`. Re-issue per
  season (close + re-issue) rather than mutating.
- **Issuer:** the DAO's credential (multisig as authority; hot signer for
  issuance).
- **Gate:** weight votes / unlock perms by reading `role`/`score`. Consider
  **tokenized** here so members see the badge in their wallet
  ([tokenized.md](tokenized.md)).

## 6. Allowlist / VIP access

**Goal:** gated content or mint access.

- **Schema** `allowlist` → `tier: u8`. Simple and cheap.
- **Gate:** client-side check is fine for low-stakes content; on-chain for
  anything that mints or moves value.

## Choosing standard vs tokenized per pattern

| Pattern | Default | Tokenize if… |
|---|---|---|
| Airdrop / fair launch | standard | never (gate is programmatic) |
| KYC reuse | standard | the user benefits from seeing the badge |
| Accredited / RWA | standard | a regulator/partner wants explorer visibility |
| Region gate | standard | never |
| DAO reputation | standard | members should see badges in-wallet ✅ |
| VIP / allowlist | standard | it doubles as a collectible ✅ |

When unsure: **standard**. Add tokenization later; it's an overlay, not a
rewrite.
