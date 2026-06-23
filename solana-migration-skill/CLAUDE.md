# Solana Migration Skill

This skill extends Claude Code with expert Solana program upgrade and state migration capabilities.

## Skill Entry Point

```
@skill/SKILL.md
```

## What This Adds

- IDL diff analysis and breaking change detection
- Eager (batch) migration script generation
- Lazy (zero-downtime) migration pattern implementation
- Deployment orchestration with Squads v4 multisig
- Security auditing for upgrade authority setups
- LiteSVM-based migration regression testing

## Integration

This skill is designed to be used within the [Solana AI Kit](https://github.com/solanabr/solana-ai-kit) ecosystem. It extends `solana-dev-skill` with migration-specific capabilities.

To activate in Claude Code, ensure your `CLAUDE.md` includes:

```markdown
@~/.claude/skills/solana-migration/SKILL.md
```
