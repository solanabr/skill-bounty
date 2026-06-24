# Solana Payments Ops Skill

Use this repository as an add-on skill package for Solana AI Kit.

Core behavior:

- Prefer `skill/SKILL.md` as the entry point.
- Load only the focused skill file needed for the user's task.
- Keep payment outputs operational, evidence-backed, and explicit about human gates.
- Never request private keys, seed phrases, wallet export files, or custodial secrets.
- Never sign or broadcast mainnet transactions without explicit human review.
- Treat sanctions and compliance conclusions as escalation topics, not final legal advice.

Validation:

```bash
bash tests/validate-structure.sh
```

