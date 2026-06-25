# Features

## 1. Fundraising Readiness Engine

**Input:** Founder profile (YAML/JSON)
**Output:** 100-point score, strengths, weaknesses, risks, actions, milestones
**Script:** `skill/scripts/score_readiness.py`

## 2. Investor Matching Engine

**Input:** Stage, sector, target raise, geography
**Output:** Ranked investors with fit scores and outreach angles
**Data:** 135+ verified investors
**Script:** `skill/scripts/match_investors.py`

## 3. Tokenomics Review Engine

**Input:** Allocation, vesting, liquidity, treasury, governance
**Output:** Risk score, dimension analysis, recommendations
**Script:** `skill/scripts/score_tokenomics.py`

## 4. Due Diligence Engine

**Input:** Documentation inventory, metrics
**Output:** PASS/WARNING/CRITICAL findings, missing docs, next steps
**Module:** `skill/modules/diligence/SKILL.md`

## 5. Investor Outreach Engine

**Input:** Email type, recipient, traction hook
**Output:** Cold emails, updates, follow-ups (founder tone)
**Module:** `skill/modules/outreach/SKILL.md`

## 6. Grant Matching Engine

**Input:** Stage, category, maturity
**Output:** Ranked grants, accelerators, hackathons
**Data:** 107+ programs
**Script:** `skill/scripts/match_grants.py`

## 7. Data Room Generator

**Input:** Available documents list
**Output:** Checklist audit with gap detection
**Script:** `skill/scripts/audit_data_room.py`

## 8. Runway & Treasury Analyzer

**Input:** Treasury, burn, revenue
**Output:** Runway months, risk tier, allocation suggestions
**Script:** `skill/scripts/analyze_runway.py`

## Commands

| Command | Engine(s) |
|---------|-----------|
| /fundraise-prepare | Readiness + runway + data room + strategy |
| /investor-match | Investor matching |
| /tokenomics-review | Tokenomics |
| /diligence-check | Diligence |
| /investor-email | Outreach |
| /grant-match | Grants |
| /data-room | Data room |
| /runway-report | Runway |
| /raise-strategy | Strategy |
