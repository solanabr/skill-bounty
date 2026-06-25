# Data Room Checklists

Used by `audit_data_room.py` and `/data-room` command.

## Fundraising Checklist

- pitch_deck
- financial_model
- cap_table
- fundraising_ask
- use_of_funds
- investor_faq
- milestones_12mo
- competitive_landscape

## Investor Data Room Checklist

- company_overview
- product_demo
- metrics_dashboard
- team_bios
- roadmap
- technical_architecture
- customer_references

## Security Checklist

- audit_report
- threat_model
- incident_response
- multisig_policy
- key_management
- bug_bounty

## Legal Checklist

- incorporation_docs
- founder_agreements
- ip_assignment
- token_legal_memo
- terms_of_service
- privacy_policy

## Financial Checklist

- bank_statements
- treasury_report
- burn_analysis
- revenue_breakdown
- vendor_contracts

## Status Definitions

| Status | Meaning |
|--------|---------|
| PASS | Document present in data room |
| WARNING | Missing but not immediate blocker |
| CRITICAL | Missing — likely diligence blocker |

Run: `python skill/scripts/audit_data_room.py <profile.yaml>`
