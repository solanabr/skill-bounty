# 🧩 agent-ux-skill

> **AI skill for the Solana AI Kit** — Analyze dApp transaction flows, generate UX optimization reports, and scaffold production-ready frontend components.

[![Solana](https://img.shields.io/badge/Solana-2026_Stack-9945FF?style=flat-square&logo=solana)](https://solana.com)
[![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](./LICENSE)
[![Skill Bounty](https://img.shields.io/badge/Superteam-Skill_Bounty-14F195?style=flat-square)](https://github.com/solanabr/skill-bounty)

---

## The Problem

Web3 dApps lose **40–60% of users** at the transaction signing step due to:

- 🔴 Wallet connection failures with no fallback UI
- 🔴 Cryptic error messages (`"custom program error: 0x1194"`)
- 🔴 No loading states during 10-second confirmation waits
- 🔴 Requiring SOL for gas before users can do anything
- 🔴 Missing retry logic on `BlockhashNotFound` errors

Founders know their UX is bad, but lack the tooling to systematically identify
and fix these issues.

## The Solution

**agent-ux-skill** is an AI skill that plugs into the
[Solana AI Kit](https://github.com/solana-labs/solana-ai-kit) and gives your
AI coding agent three superpowers:

| Capability              | What it does                                                                 |
|-------------------------|------------------------------------------------------------------------------|
| **🔍 UX Audit**         | Analyzes your transaction flow against a 20+ point checklist and outputs a severity-ranked report. |
| **🧱 Scaffold UI**      | Generates production-ready React/Vue components: wallet guards, transaction toasts, error boundaries, priority fee selectors. |
| **⛽ Gasless Flow**      | Guides implementation of fee-payer architecture, Octane relays, or session keys so users never need SOL to transact. |

---

## Architecture

This skill follows the **progressive loading** pattern — the AI agent only
loads the specific instructions it needs, keeping token usage minimal:

```
skill/
├── SKILL.md            ← Router (entry point — routes to sub-files)
├── ux-audit.md         ← UX audit checklist & report template
├── scaffold-ui.md      ← React/Vue component templates
└── gasless-flow.md     ← Fee payer / relay / session key guides
```

The router (`SKILL.md`) evaluates the user's intent and loads **only the
relevant file** — never all three at once.

---

## Installation

### Option 1: Installer Script

```bash
# Clone this repo
git clone https://github.com/your-username/agent-ux-skill.git
cd agent-ux-skill

# Set the path to your Solana AI Kit installation
export SOLANA_AI_KIT_DIR="/path/to/solana-ai-kit"

# Run the installer
chmod +x install.sh
./install.sh
```

### Option 2: Manual Copy

```bash
cp -r skill/ /path/to/solana-ai-kit/skills/agent-ux-skill/
```

### Option 3: Git Submodule

```bash
cd /path/to/solana-ai-kit
git submodule add https://github.com/your-username/agent-ux-skill.git skills/agent-ux-skill
```

---

## Usage

Once installed, your AI agent will automatically detect the skill. Use natural
language prompts:

### UX Audit

```
"Audit the UX of my Solana dApp. My program ID is Fg6P...abc.
Here's a recent transaction: 5Kx9...xyz"
```

The agent will analyze your transaction flow and produce a structured report
with **Critical / Warning / Info** findings, each with a concrete fix.

### Scaffold Components

```
"Scaffold wallet connection and transaction UI components for my
Next.js app using React and CSS Modules."
```

The agent generates 5 production-ready components:
- `WalletConnectionGuard` — conditional rendering based on wallet state
- `TransactionToast` — real-time tx status feedback
- `SendTransactionButton` — one-click send with simulation, retry, priority fees
- `SolanaErrorBoundary` — catches and decodes Anchor/program errors
- `PriorityFeeSelector` — user-facing tx speed picker (Slow / Standard / Fast)

### Gasless Transactions

```
"Add gasless transactions to my dApp so users don't need SOL.
I want a server-side fee payer approach."
```

The agent provides a complete server endpoint + client hook with rate limiting,
security validation, and transaction co-signing.

---

## Tech Stack

| Layer           | Technology                                                |
|-----------------|-----------------------------------------------------------|
| Solana SDK      | `@solana/web3.js` v2                                      |
| Wallet Adapter  | `@solana/wallet-adapter-react` v0.15+                     |
| React           | React 19 with `"use client"` directives                   |
| Vue             | Vue 3.5+ Composition API (`<script setup lang="ts">`)     |
| Transactions    | Versioned Transactions, Compute Budget, Address Lookup Tables |

---

## Submitting to the Skill Bounty

This skill is designed for submission to the
[Superteam Earn Skill Bounty](https://github.com/solanabr/skill-bounty).

### Steps to Submit

1. **Fork** the [skill-bounty repository](https://github.com/solanabr/skill-bounty).
2. **Copy** the `skill/` directory into the fork under `skills/agent-ux-skill/`.
3. **Add** this `README.md` to the root of your submission.
4. **Open a Pull Request** with:
   - Title: `[Skill Submission] agent-ux-skill`
   - Description: Link to this README and a brief summary of the three capabilities.
5. **Include a demo** — record a short video or GIF showing the agent
   performing a UX audit or scaffolding components.

---

## Contributing

Contributions are welcome. Key areas:

- **New audit checks** — add to the checklist in `ux-audit.md`
- **Framework support** — add Svelte/SolidJS component variants to `scaffold-ui.md`
- **Relay integrations** — add new gasless relay providers to `gasless-flow.md`

Please open an issue before submitting large changes.

---

## License

MIT — see [LICENSE](./LICENSE) for details.
