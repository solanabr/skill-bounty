---
name: solana-token-launch-safety-skill
description: Guide agents through safe Solana SPL Token and Token-2022 launch planning, preflight review, authority and metadata checks, liquidity readiness, and post-launch monitoring. Use when Codex is asked to plan, audit, or verify a Solana token launch, review a mint or launch config, compare Token Program versus Token-2022, assess token authorities/extensions, prepare mainnet launch runbooks, or produce founder-facing token launch risk reports.
---

# Solana Token Launch Safety

Use this skill to turn a token idea, mint address, or launch configuration into a practical launch-safety review. The goal is to catch irreversible mistakes before mainnet: wrong token program, unsafe authorities, wallet-incompatible Token-2022 extensions, mutable metadata surprises, weak custody, and liquidity launch gaps.

## Safety Rules

- Treat mainnet actions as irreversible. Do not run, sign, or recommend final mainnet transactions unless the user explicitly asks for that exact action.
- Never ask for or handle private keys, seed phrases, raw keypair files, or signing authority secrets.
- Prefer devnet rehearsal, simulation, read-only RPC inspection, and checklist output before any mainnet write.
- Avoid legal, tax, investment, or price-prediction advice. Phrase compliance and market points as operational risks to review with qualified humans.
- Use official docs or current primary sources when making protocol-specific claims.

## Workflow

1. Capture context:
   - token program: SPL Token Program or Token-2022
   - cluster and mint address, or planned launch config
   - decimals, supply model, mint/freeze/update authorities
   - Token-2022 extensions and why each is needed
   - metadata, logo/URI, distribution plan, liquidity venue, custody, multisig, monitoring

2. Choose references:
   - Program or extension choice: read `references/token-program-decision.md`.
   - Authorities, custody, revocation: read `references/authority-and-custody.md`.
   - Metadata, supply, airdrops, ATAs: read `references/metadata-and-distribution.md`.
   - Liquidity, wallet/CEX readiness, monitoring: read `references/liquidity-and-market-readiness.md`.
   - Full launch sequence: read `references/mainnet-launch-runbook.md`.

3. If the user provides structured config, run:

```bash
python scripts/token_launch_check.py --config path/to/launch.json
```

The script returns a markdown risk register and checklist. Use it as evidence, then add human reasoning.

4. Produce the review:
   - short launch verdict: `Ready`, `Ready with caveats`, or `Not ready`
   - risk register table: severity, area, finding, evidence, recommended action
   - pre-mainnet checklist
   - concrete next steps and owners

## Config Shape

The checker accepts JSON like:

```json
{
  "token_program": "token-2022",
  "decimals": 6,
  "supply": {"fixed": true, "cap": "1000000000"},
  "extensions": ["metadata_pointer", "transfer_fee"],
  "authorities": {
    "mint_authority": "multisig",
    "freeze_authority": "none",
    "update_authority": "multisig",
    "revoke_plan": "after launch rehearsal"
  },
  "metadata": {
    "name": "Example Token",
    "symbol": "EXMPL",
    "uri": "https://example.com/token.json",
    "immutable": true
  },
  "liquidity": {
    "venue": "orca",
    "lock_or_burn_plan": "documented",
    "price_bounds": "documented"
  },
  "ops": {
    "wallet_compatibility_plan": "tested Phantom, Backpack, Solflare",
    "devnet_rehearsal": true,
    "incident_plan": "published runbook"
  }
}
```

## Output Standard

Keep findings practical and evidence-bound. Do not overstate certainty when the input lacks on-chain data. If the user supplies only an idea, produce a planning checklist; if they supply a mint/config/transactions, produce a verification report with exact gaps.
