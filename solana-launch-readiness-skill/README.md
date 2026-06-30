# Solana Launch Readiness Skill

A safety-first agent skill for pre-launch Solana dApp review.

This skill helps Claude, Codex, and other `SKILL.md`-compatible coding agents review a Solana dApp before launch. It focuses on practical production readiness: wallet integration, transaction flow, RPC and environment separation, frontend/backend trust boundaries, error handling, logging, build/deploy state, and the handoff needed before mainnet.

It is designed to complement Solana AI Kit workflows without competing with generic Solana coding skills. Instead of teaching an agent how to build every Solana feature, it gives the agent a structured way to catch launch blockers and produce a clear readiness report.

## What It Does

- Guides an agent through a bounded pre-launch Solana dApp risk scan.
- Produces a written launch-readiness report with critical blockers, risks, quick fixes, owner questions, and next milestones.
- Keeps reviews safe by avoiding seed phrases, private keys, production wallet access, real customer data, and unapproved mainnet actions.
- Works with incomplete inputs such as screenshots, sanitized logs, public repos, architecture notes, devnet transactions, and environment examples with secrets removed.

## What It Is Not

This is not a formal smart contract audit, legal review, financial certification, or mainnet deployment approval. It is a practical engineering review skill for agents that need to help teams avoid broken launches and obvious production-risk mistakes.

## Repository Structure

```text
solana-launch-readiness-skill/
├── README.md
├── SKILL.md
├── install.sh
├── examples/
│   ├── launch-readiness-report-template.md
│   ├── wallet-integration-checklist.md
│   ├── transaction-flow-checklist.md
│   └── env-rpc-mainnet-checklist.md
├── prompts/
│   ├── prelaunch-review-prompt.md
│   └── dapp-risk-scan-prompt.md
└── LICENSE
```

## Install

From the repository root:

```bash
sh install.sh
```

By default this copies the skill into:

```text
~/.claude/skills/ext/solana-launch-readiness
```

You can pass a custom install path:

```bash
sh install.sh ./my-agent-skills/solana-launch-readiness
```

The installer is intentionally simple:

- no network calls
- no package installation
- no `sudo`
- fails if required files are missing
- prints the install path

## Usage Examples

Ask your agent:

```text
Use the Solana launch readiness skill to review this dApp before mainnet.
Inputs: public repo, devnet transaction links, sanitized .env.example, wallet flow screenshots, and known errors.
Do not request seed phrases, private keys, production wallet access, or real user data.
Return a launch blocker report with critical/high/medium/low risks and quick fixes.
```

Or:

```text
Run a pre-launch risk scan for our Solana checkout flow.
Focus on wallet connection, transaction construction, simulation/preflight, RPC/mainnet separation, logging, and backend trust boundaries.
```

## Recommended Inputs

- Public repo or selected files
- Sanitized `.env.example` or config notes
- Wallet connection screenshots or short screen recording
- Devnet/testnet transaction signatures
- Error logs with secrets removed
- Architecture notes for frontend, backend, RPC provider, indexer, and deployment target
- Build and deploy commands
- Owner notes about intended mainnet behavior

## Safety Notes

The skill tells agents to refuse or stop when asked for:

- seed phrases or private keys
- production wallet access
- live treasury/admin account access
- exploit, bypass, phishing, malware, or wallet-draining work
- real customer/user data for a first pass
- mainnet deployment without explicit human approval

## License

MIT
