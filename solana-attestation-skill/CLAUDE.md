# solana-attestation skill

This repo is an agent skill for the **Solana Attestation Service (SAS)**.

- Entry point: [`skill/SKILL.md`](skill/SKILL.md) — a router that progressively
  loads focused `.md` files. Read it first; load other files only as a task needs.
- Code snippets live inline in each `skill/*.md`; for a full runnable program,
  [`skill/resources.md`](skill/resources.md) links the official examples.
- Install into `~/.claude/skills` with [`install.sh`](install.sh).

When working on SAS tasks, always apply the non-negotiable rules in `SKILL.md`:
no PII on-chain, verify the issuer (not just existence), reject paused/expired,
wallet ≠ human, pin the SDK, and remember revoke = close (no update instruction).
