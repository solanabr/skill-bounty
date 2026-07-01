# Solana Attestation Skill

A production-grade Claude Code / Codex **agent skill** for building with the
[Solana Attestation Service (SAS)](https://attest.solana.com/docs) — the Solana
Foundation's on-chain credential layer. It teaches an agent to issue, verify,
revoke, and gate on **attestations**: verifiable on-chain claims behind
KYC-once-verify-everywhere, sybil-resistant airdrops, RWA / accredited-investor
gating, region gating, and DAO reputation.

## The problem it solves

SAS shipped as the canonical "prove a fact about a wallet, reuse it everywhere"
primitive, but there's **no opinionated, integration-grade guidance** for it.
Teams hand-roll issuer/verifier flows, mis-design schemas (leaking PII on-chain),
trust attestations without checking the issuer, and forget that SAS has *no
revoke instruction* (you close), *no data updates*, and a *schema pause* kill
switch. This skill encodes the correct patterns — and the footguns — so an agent
gets it right the first time, against the live 2026 SDK.

It's deliberately a gap nobody else has filled: at audit time, the SAS primitive
had **zero dedicated agent-skill coverage** across the Solana ecosystem and the
open skill-bounty submissions.

## What's inside

A progressive, token-efficient skill: a thin `SKILL.md` router loads only the
focused file a task needs.

```
skill/
  SKILL.md              # router + non-negotiable rules (always loaded)
  concepts.md           # data model: Credential / Schema / Attestation, PDAs, layouts
  issuer.md             # stand up an issuer: credential, schema design, issue
  verifier.md           # client + on-chain verification and gating
  lifecycle.md          # revoke (=close), expiry, rotate, pause, signer rotation
  tokenized.md          # soulbound Token-2022 attestations
  privacy-and-trust.md  # no-PII-on-chain, trust-the-issuer, wallet≠human, footguns
  patterns.md           # airdrop / KYC / RWA / region / DAO recipes
  resources.md          # program ID, SDK, versions, official runnable examples
agents/                 # attestation-engineer subagent
commands/               # /setup-issuer, /verify-gate scaffolds
rules/                  # TypeScript conventions for generated SAS client code
```

Each `.md` carries the working code snippets inline (issuer, verifier, lifecycle,
tokenized). The skill guides an agent to write correct SAS code; for a full
end-to-end runnable program, `resources.md` points to the official
`attestation-flow-guides` examples.

## Install

```bash
git clone <this-repo>
cd solana-attestation-skill
./install.sh            # copies skill/ -> ~/.claude/skills/solana-attestation
```

Then open a new Claude Code session and ask anything about Solana attestations,
credentials, on-chain KYC, or sybil resistance — the skill routes automatically.
It's also `user-invocable`, so `/solana-attestation` works.

## Key facts (verified)

- **Program ID:** `22zoJMtdu4tQc2PzL74ZUT7FrwgB1Udec8DdW4yw4BdG` — same on
  mainnet-beta and devnet; native (Pinocchio), upgradeable.
- **SDK:** `sas-lib` (1.0.x) on `@solana/kit` (web3.js v2); Node ≥ 22, CLI ≥ 2.2.
- Always rehearse on **devnet** (identical program) and **pin the SDK version**.

## Status & caveats

`sas-lib` is pre-stable (1.0.x) and the program is upgradeable. Facts were verified
against source, npm, and live RPC as of mid-2026; the TypeScript snippets follow
the official `attestation-flow-guides` examples. The on-chain (Rust) verification
pattern is the intended derive-and-read mechanism but has no first-party Rust
example upstream — validate against the live account layout and test on devnet
before mainnet. Re-confirm the program ID and package version before deploying.

## License

MIT — see [LICENSE](LICENSE). Built as a submission to the Solana AI Kit skill
bounty; designed to be merged or submoduled into the kit.
