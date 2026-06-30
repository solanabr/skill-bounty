# Security — Threat Model and Guarantees

Be precise about what this system proves and what it does not. Overclaiming is itself a security failure.

## What the ledger guarantees

| Guarantee | Mechanism |
|-----------|-----------|
| Any edit to a recorded decision is detectable | content hash recomputation in `verifyChain` |
| Reordering / deleting entries is detectable | `prevHash` chain links + contiguous index check |
| Forging history undetectably requires re-hashing **every** later entry | each entry commits to the previous hash |
| Even a fully re-hashed local chain is caught | the head was already anchored on-chain (immutable) |
| Convictions are well-formed | `[0,1]` validation at append time (no silent NaN) |
| Identical decisions hash identically | canonical JSON (sorted keys, non-finite rejected) |

## What it does NOT guarantee (be honest)

- **It does not prove the agent ran the code it claims.** The agent could record a decision it didn't
  actually act on. Binding execution to the record needs a TEE / attested runtime — roadmap, not shipped.
- **It does not prove the *inputs* were real.** Garbage-in is still recorded faithfully; the ledger
  proves *what was recorded and when*, anchored, not that the recorded evidence was true.
- **Calibration is only as honest as the outcome source.** Scores are grounded in Jupiter Predict
  resolutions; a compromised or wrong outcome source yields wrong scores. Provenance is recorded so the
  source is auditable.
- **Memo anchoring stores no access control.** Anyone can write a Memo; the anchor proves *existence at a
  time*, not *authorization*. The PDA production path adds ownership — see [onchain-anchor.md](onchain-anchor.md).

## Operational security (non-negotiable)

- **No secrets in code or git.** Keys, RPC urls, API keys, mints, amounts are env/config. `.env`, `*.key`,
  `*.pem`, keypair JSONs are gitignored. The Memo program id comes from the SDK constant, not a literal.
- **Devnet first.** Examples default to devnet; never airdrop or use an ephemeral key on mainnet.
- **Read path is read-only.** The MCP tools and scoring never sign or send; only `/anchor-root` touches a
  wallet, and only to write a Memo.
- **Fail loud.** Out-of-range probabilities, non-finite numbers, geo-blocked fetches, and broken chains
  all throw / return explicit failures rather than degrading silently.

## Delegate program/client security
Program-level security (account validation, signer checks, CPI safety, reentrancy, overflow) and client
security fundamentals are **core** concerns. Use the installed `solana-dev` core skill's security
checklist for the anchor program and any wallet integration — this skill does not duplicate it.
