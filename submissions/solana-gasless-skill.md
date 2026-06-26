# solana-gasless-skill

- **Author:** Yash (@yashbudhia)
- **Repo:** https://github.com/yashbudhia/solana-gasless-skill
- **License:** MIT
- **Category:** Onboarding / Account Abstraction / Infra â€” cross-domain (DeFi, payments, games, AI agents)

## Problem
New users cannot act on Solana without SOL â€” they cannot even afford the rent to
create the token account that receives your token. And the relayer that pays
those fees is a high-value attack surface: a key that pays for whatever it
co-signs. Done naively, it gets drained.

## What it does
Makes Claude Code / Codex build drain-resistant gasless infrastructure:
fee-payer/relayer sponsorship, sponsored ATA/rent creation, fee-in-token
(Kora / Octane / Circle Gas Station), session keys for one-tap UX, and the
relayer-security layer (simulation, deny-by-default allowlist, fee-payer-abuse
detection, compute/priority caps, rate limiting, balance-delta guards,
Lighthouse assertions, budget + kill switch).

## Why it is novel
No gasless / fee-sponsorship / account-abstraction skill exists in the Solana AI
Kit hub or among the open skill-bounty submissions (verified by scanning all 55
PRs + the kit skill hub). Bridging, oracles, indexing, multisig, and LST are
already covered; this gap is not.

## Quality
- Progressive disclosure: thin SKILL.md router + 8 focused sub-skills.
- Ships /gasless-setup and /relayer-audit commands, a gasless-engineer agent, and
  auto-loaded relayer-safety rules.
- Runnable, tested reference relayer (reference/): the policy gate in TypeScript
  with a 25-test hermetic adversarial suite (typecheck clean, 25/25 green).
- MIT, ready to submodule into ext/.
