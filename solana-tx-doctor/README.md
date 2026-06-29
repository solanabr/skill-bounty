# solana-tx-doctor 🩺

**An Agent Skill that diagnoses and fixes Solana transactions.**

> *"Why did my transaction fail — or why won't it land?"* is the single most
> common question in Solana development. `solana-tx-doctor` turns that into a
> fast, deterministic workflow your AI agent can run: **reproduce → simulate →
> decode → fix → land.**

Built for the [Solana AI Kit](https://github.com/solanabr/solana-ai-kit) skill
format — drop-in for Claude Code and any kit-compatible agent.

## The problem it solves

Solana's failure modes are notoriously opaque to newcomers and a constant
time-sink for experienced builders:

- Errors surface as bare hex codes (`custom program error: 0x1771`) with no
  message.
- Transactions silently disappear under congestion (dropped before landing).
- The same symptom ("it failed") maps to a dozen unrelated root causes —
  compute limits, slippage, stale blockhash, rent, missing accounts, priority
  fees.

Most agents either guess or blindly bump fees. This skill encodes the **actual
diagnostic process** a senior Solana engineer follows, with documented error
tables and code-level fixes — so the agent debugs instead of guessing.

## What's inside

```
solana-tx-doctor/
├── skill/
│   ├── SKILL.md               # Entry point + diagnostic workflow + routing
│   ├── diagnose-errors.md     # Decode runtime / Anchor / SPL / custom error codes
│   ├── simulate-and-logs.md   # simulateTransaction + reading program logs
│   ├── landing-transactions.md# Priority fees, compute budget, blockhash, retries, Jito
│   ├── common-failures.md     # Symptom → cause → fix catalog
│   ├── preflight-checklist.md # Validate a tx before sending
│   └── resources.md           # Official docs, RPC refs, explorers, tools
├── agents/
│   └── tx-doctor.md           # Focused triage sub-agent persona
├── commands/
│   └── diagnose-tx.md         # /diagnose-tx <signature|base64> workflow
├── install.sh                 # Install into ~/.claude/skills/
├── CLAUDE.md
├── LICENSE                    # MIT
└── README.md
```

The skill uses **progressive disclosure**: `SKILL.md` is small and always
loaded; the heavy reference files load only when the task needs them, keeping
context lean.

## Install

```bash
git clone https://github.com/nskeyru/solana-tx-doctor.git
cd solana-tx-doctor
./install.sh            # or ./install.sh -y to skip the prompt
```

This copies the skill to `~/.claude/skills/solana-tx-doctor`. Restart Claude
Code (or run `/skills`) and try:

```
diagnose this Solana tx: 5j7s...   (a signature)
my swap fails with custom program error: 0x1771
my transaction never confirms during congestion
```

## Example

> **You:** my transaction failed with `custom program error: 0x1`
>
> **Agent (with skill):** `0x1` from the **SPL Token program** is
> `InsufficientFunds` — the source token account doesn't hold enough tokens for
> the transfer amount (note: token amounts are in base units, not UI decimals).
> Simulate to confirm which instruction throws, check the account balance with
> `getTokenAccountBalance`, and verify you're scaling by `10**decimals`. → see
> `diagnose-errors.md` and `common-failures.md`.

## Scope & stack

Targets the **2026 Solana stack**: `@solana/web3.js`, `@solana/kit`, Anchor, and
the Solana CLI. Every error code and fix is grounded in official documentation
(linked in `resources.md`). No external executables, no network calls at install
time — just markdown the agent reads.

## License

MIT © 2026 nskeyru. Free to merge or submodule into the Solana AI Kit.
