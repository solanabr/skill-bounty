# CLAUDE.md — Smart Transactions Skill Developer Guide

This document outlines the development guidelines, commands, and project structure for the `smart-transactions-skill` repository.

## Commands

### Skill Maintenance & Validation
- **Lint Markdown**: `npx markdownlint-cli "skill/**/*.md" "agents/**/*.md" "commands/**/*.md"` (if markdownlint is installed)
- **Verify Shell Scripts**: `shellcheck install.sh`
- **Link Check**: `npx markdown-link-check README.md skill/*.md agents/*.md commands/*.md`

### Test Installation
- **Local Install (Dry Run)**: `./install.sh --dry-run`
- **Local Install (Actual)**: `./install.sh`
- **Verify Loaded Skill**: `claude skill list` or check `~/.claude/skills/`

---

## Development Guidelines

### 1. Progressive Loading Pattern
Our skill is designed to load quickly. Keep `skill/SKILL.md` as a lightweight routing hub containing only metadata, trigger keywords, and a routing table. Do not put code examples in `SKILL.md` directly; place them in their respective topic files under `skill/` (e.g., `jito-bundles.md`, `yellowstone-grpc.md`).

### 2. Code Example Standards
All Rust code examples in skill files must:
- Be compile-ready or syntactically valid against Solana SDK v2.
- Use explicit error handling (no `unwrap` or `unwrap_or` without comment).
- Include standard imports so the developer agent knows which crates are required.

### 3. Markdown Formatting
- Use standard GitHub Flavored Markdown (GFM).
- Ensure all relative links to other files are well-formed (e.g. `[Jito Bundles](jito-bundles.md)`).
- Keep lines relatively short to prevent wrapping issues in terminal views.

### 4. Agent Integrity
When writing agent files in `agents/`:
- Keep the competencies focused and distinct.
- Do not duplicate instructions between `tx-engineer` and `tx-debugger`. Let them refer to the same underlying skill files.
