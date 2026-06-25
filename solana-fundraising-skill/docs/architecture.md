# Architecture

## Overview

Solana Fundraising Skill is a progressive-loading agent skill with deterministic Python engines and structured data layers.

```mermaid
flowchart TB
  subgraph entry [Entry Points]
    Hub[skill/SKILL.md]
    Cmds[commands/*.md]
    Agent[agents/solana-fundraising-agent.md]
  end

  subgraph modules [Modules - Load on Demand]
    R[readiness]
    I[investor-match]
    T[tokenomics]
    D[diligence]
    O[outreach]
    G[grants]
    DR[data-room]
    RW[runway]
    S[strategy]
  end

  subgraph engines [Deterministic Engines]
    PY[skill/scripts/*.py]
  end

  subgraph data [Data Layer]
    INV[investors.json]
    GR[grants.json]
  end

  Hub --> modules
  Cmds --> modules
  Agent --> Hub
  modules --> PY
  modules --> data
  PY --> data
```

## Progressive Loading Tiers

| Tier | Content | When Loaded |
|------|---------|-------------|
| 1 | Skill metadata (name, description) | Discovery |
| 2 | Hub SKILL.md | Skill activation |
| 3 | Module SKILL.md | Task match |
| 4 | References, scripts, data | On demand |

## Script vs LLM Responsibilities

| Task | Owner |
|------|-------|
| Numeric scoring | Python scripts |
| Investor/grant ranking | Python scripts |
| Qualitative VC commentary | LLM |
| Outreach prose | LLM (template-guided) |
| Strategy sequencing | LLM (script-informed) |

## Install Mapping

Source repo installs to `$CONFIG_DIR/skills/solana-fundraising/` via [install.sh](../install.sh).

## Solana AI Kit Integration

Register as submodule at `.claude/skills/ext/solana-fundraising/` and add Task Routing row in kit hub.
