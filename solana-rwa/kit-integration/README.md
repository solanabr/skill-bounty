# Slotting into the Solana AI Kit

This skill mirrors the structure of [`solana-game-skill`](https://github.com/solanabr/solana-game-skill) so it drops into [`solana-ai-kit`](https://github.com/solanabr/solana-ai-kit) the same way: as a submodule under `.claude/skills/ext/` plus one entry in the skill registry.

## 1. Add as a submodule

```bash
# from the solana-ai-kit repo root
git submodule add https://github.com/Techkeyy/solana-rwa .claude/skills/ext/solana-rwa
git submodule update --init --recursive
```

This matches the kit's existing pattern (e.g. `.claude/skills/ext/solana-game`, `.claude/skills/ext/qedgen`). The skill entry point is then at `.claude/skills/ext/solana-rwa/skill/SKILL.md`.

## 2. Register it

Append [`registry-entry.json`](registry-entry.json) to the `entries` array in `.claude/skills/skill-registry.json` (and the mirrored `plugin/skills/skill-registry.json`).

The entry uses a new `"domain": "solana-rwa"`. If maintainers prefer to fold it into an existing domain, `"solana-defi"` or `"solana-infra"` both work — RWA spans token engineering, compliance, and treasury. It's a one-word change; the routing in `SKILL.md` is unaffected.

## 3. Surface it in the hub (optional)

If the kit's hub `SKILL.md` lists domains/skills explicitly, add a row pointing at the RWA skill so the router can reach it. The skill's own `SKILL.md` already provides full progressive-disclosure routing once loaded.

## Why it fits

- **No overlap** with the kit's seed skills (`crypto-legal`, `position-manager`, `solana-auditor`) — those cover statute/compliance, CLMM LP management, and audits respectively; none touch RWA issuance or distribution.
- **Complements** existing kit pieces: delegates program scaffolding to `ext/solana-dev`, points at `solana-dev → testing.md` for fork tests, and references the same DeFi/infra building blocks the kit already catalogs.
- **Progressive / token-efficient**: a thin `SKILL.md` router loads only the focused `.md` file the task needs.
- **Safe to vendor**: MIT, pure-markdown + two short read-only scripts, no telemetry, no key custody, holder data git-ignored.

## Verifying the submodule install

```bash
test -f .claude/skills/ext/solana-rwa/skill/SKILL.md && echo "entry point present"
python -c "import json,sys; json.load(open('.claude/skills/skill-registry.json')); print('registry valid')"
```
