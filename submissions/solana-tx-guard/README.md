# solana-tx-guard

Pre-sign transaction safety for Solana wallets and autonomous agents.

- **Repo:** https://github.com/ace-coderr/solana-tx-guard
- **Author:** ace-coderr
- **License:** MIT

## Summary

This is not a link-only placeholder. The submission is a runnable, tested skill:

- Progressive `SKILL.md` routing to 8 focused sub-skills
- A working TypeScript analyzer (`analyzer/`) with **8 passing fixtures**
- `agents/`, `commands/`, `rules/`, dual installers, MIT — mirrors `solana-game-skill`

## The gap it fills

Every existing Solana security skill audits **program source code**. Nothing
guards the **moment of signing** — where most real drains land. Modern drains
move zero tokens at sign time, so wallet balance-simulation shows nothing.

## What the skill does

Decodes a transaction's *intent* (legacy + v0) and flags the takeover/drain
classes simulation misses, returning an `allow`/`warn`/`block` verdict (plus a
JSON gate + non-zero exit for autonomous agents):

- Owner reassignment (System `Assign`)
- Token account ownership transfer (`SetAuthority(AccountOwner)`)
- Unlimited delegate (`Approve`)
- Durable-nonce replay (the 2026 Drift ~$270M vector)
- Program-upgrade-authority change (TOCTOU swap)
- Address-lookup-table-obscured accounts, known-malicious addresses

Honest by design: it never reports "safe," always carries the standing caveats,
and never advises signing through a failed simulation.

## Evidence

`cd analyzer && npm install && npm run build && npm test` → `8 passed, 0 failed`.

## Residual risks / scaffolded layers

Live drainer-address feed and lookalike-recipient detection ship as documented
extension points (seed set + clean merge point), not as overstated features.
