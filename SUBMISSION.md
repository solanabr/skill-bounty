# Superteam Submission

## Listing

Ship useful agent skills we can add to Solana AI Kit

## Submission Link

Public repo or PR link: use the GitHub PR URL for this branch when submitting to Superteam.

## Questionnaire Answers

### 1. Did you contribute towards existing repos or is it a new idea?

This is a new skill package built for the Solana AI Kit bounty. It follows the
reference skill structure with a progressive `skill/SKILL.md` entry point,
focused sub-skill files, agents, commands, safety rules, examples, install
scripts, and a structure validator.

The skill is designed to be added as an independent Solana AI Kit skill or used
as a template for a PR into `solanabr/skill-bounty`.

### 2. What is your closest "competing" skill?

The closest existing skills are broad Solana developer skills and security/audit
skills. This package is narrower and more operational: it focuses specifically
on transaction failure forensics.

It helps an agent debug:

- failed transaction signatures,
- Anchor custom errors and constraints,
- RPC simulation failures,
- CPI log failures,
- compute budget and priority fee problems,
- SPL Token and Token-2022 account mismatches,
- client/IDL drift.

That makes it complementary to general Solana development skills. It is not a
replacement for broad docs or audits; it is a daily debugging workflow for
engineers shipping Solana apps.

### 3. Post any links/proofs that show why you should be the creator of this skill? Founder market fit

This submission was built from hands-on bounty workflow experience where failed
transactions, CI logs, generated clients, and unclear maintainer feedback need
to be converted into specific fixes quickly.

The package demonstrates fit through the artifact itself:

- It encodes repeatable debugging workflows instead of generic advice.
- It includes concrete examples for `ConstraintSeeds`, compute exhaustion, and
  token owner mismatch.
- It includes safety rules to avoid unsafe wallet or mainnet behavior.
- It is structured for token-efficient progressive loading.
- It includes a validator so maintainers can quickly check the package shape.

## Suggested Review Path

```bash
node scripts/validate-structure.js
```

Then inspect:

1. `skill/SKILL.md` for routing and output format.
2. `skill/evidence-checklist.md` for the evidence-first workflow.
3. `skill/anchor-errors.md` and `skill/token-accounts.md` for concrete
   debugging coverage.
4. `examples/` for realistic diagnostic outputs.

## Why This Should Be In The Kit

Solana builders hit failed transactions every day. General documentation helps,
but agent workflows need a disciplined debugging protocol:

- collect the right evidence,
- identify the failing instruction/CPI/account,
- map errors to source or IDL,
- patch minimally,
- simulate before retrying.

This skill gives the Solana AI Kit that protocol.
