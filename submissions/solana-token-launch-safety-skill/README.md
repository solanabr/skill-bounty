# Solana Token Launch Safety Skill

An AI-agent skill for planning and auditing Solana SPL Token and Token-2022 launches before mainnet.

It helps agents produce practical launch-safety reviews covering:

- SPL Token Program versus Token-2022 selection
- Token-2022 extension risk and compatibility
- mint, freeze, metadata, and extension authorities
- metadata durability and distribution math
- associated token accounts and airdrops
- liquidity launch readiness
- devnet rehearsal, mainnet execution, and post-launch monitoring

## Why This Exists

Token launches fail in boring, expensive ways: retained mint authorities, single-sig metadata, unsupported Token-2022 extensions, mutable assets, unrehearsed distributions, or liquidity plans that are not operationally clear. This skill gives agents a structured way to catch those problems before launch.

## Install

Copy this repository into a Codex skill root, or run:

```bash
./scripts/install.sh "$HOME/.codex/skills"
```

Then ask Codex to use `solana-token-launch-safety-skill` for a token launch plan, config review, or pre-mainnet checklist.

For the Solana AI Kit bounty, the canonical kit-ready skill lives in `skill/`.

## Structure

```text
skill/
  SKILL.md
  agents/
    openai.yaml
  references/
    token-program-decision.md
    authority-and-custody.md
    metadata-and-distribution.md
    liquidity-and-market-readiness.md
    mainnet-launch-runbook.md
  scripts/
    token_launch_check.py
README.md
LICENSE
SUBMISSION.md
```

## Example

```bash
python scripts/token_launch_check.py --config example-launch-config.json
```

The script emits a markdown risk register. Codex then combines the register with the focused references to write a founder-facing launch review.

## Primary Sources

- Solana Token Extensions: https://solana.com/docs/tokens/extensions
- SPL Token-2022 docs: https://www.solana-program.com/docs/token-2022
- SPL Token docs: https://spl.solana.com/token
- Associated Token Account docs: https://spl.solana.com/associated-token-account
- Metaplex Token Metadata docs: https://developers.metaplex.com/token-metadata

## Bounty Fit

This is a novel, production-oriented Solana skill focused on a recurring founder problem: safe token launch operations. It complements broad Solana development skills by focusing on launch readiness, irreversible authority choices, Token-2022 compatibility, and founder-facing go/no-go reporting.

See `SUBMISSION.md` for the bounty questionnaire draft.

## License

MIT
