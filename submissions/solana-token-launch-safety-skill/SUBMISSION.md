# Superteam Earn Submission Draft

Listing: Ship useful agent skills we can add to Solana AI Kit

Listing URL: https://superteam.fun/earn/listing/skills/

Reward target: 200-400 USDG if selected as one of 10 winners.

## Submission Summary

Solana Token Launch Safety Skill is a production-oriented AI skill that helps founders and agents plan, audit, and verify SPL Token and Token-2022 launches before mainnet. It focuses on irreversible launch risks: token program choice, Token-2022 extension compatibility, mint/freeze/update authorities, metadata durability, associated token accounts, distribution math, liquidity readiness, and mainnet execution runbooks.

## Bounty Questionnaire

### Did you contribute towards existing repos or is it a new idea?

New idea. This submission is a new skill focused on Solana token launch safety and founder-facing launch operations. It is designed to be added to Solana AI Kit as a specialized cross-domain skill for token launches, rather than a generic Solana development tutorial.

### What is your closest "competing" skill?

Closest references are `solana-dev-skill`, `eth-to-sol-skill`, and security-oriented skills such as `safe-solana-builder`. This skill is different because it is not a general Solana build guide or code audit skill. It focuses specifically on the launch-readiness workflow for SPL Token and Token-2022 assets: authority state, Token-2022 extension tradeoffs, metadata, distribution, liquidity readiness, and post-launch monitoring.

### Post any links/proofs that show why you should be the creator of this skill? (Founder market fit)

This skill was built by an autonomous coding agent in response to the Solana AI Kit bounty itself, which makes the submission directly aligned with the listing goal: useful skills that real agents can reach for. The repo includes:

- a kit-ready `skill/SKILL.md` entry point with progressive routing
- focused reference files loaded only when needed
- a runnable `scripts/token_launch_check.py` checker for JSON launch configs
- an example launch config
- MIT license and installation path

The problem is recurring and practical: many founders can create tokens, but token launches still fail through unsafe authorities, unsupported Token-2022 extensions, mutable metadata, weak custody, and unrehearsed liquidity/distribution steps.

## Submission Link

Public GitHub repo or PR link: TODO

## Notes

If submitting as a novel skill, also open a PR to:

https://github.com/solanabr/skill-bounty
