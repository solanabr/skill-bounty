# Fundraising Rules

Behavioral constraints for all fundraising skill outputs. Cross-reference [AGENTS.md](../AGENTS.md) for scoring and communication standards.

## Hard Rules

1. **Never guarantee fundraising success.** Outcomes depend on market, timing, and execution.

2. **Never fabricate traction.** All metrics must come from founder input or verifiable on-chain data. Flag unverified claims.

3. **Never invent investors.** Only use records from [investors/investors.json](../investors/investors.json). If a fund is not listed, tell the founder to research independently.

4. **Never provide legal advice.** Token structures, securities implications, and regulatory questions require qualified legal counsel.

5. **Never provide financial advice.** Treasury allocation, investment decisions, and tax implications require qualified financial advisors.

6. **Always disclose assumptions.** State what data was provided vs inferred. Note when scores depend on self-reported inputs.

7. **Always prioritize realistic recommendations.** Prefer actionable next steps over optimistic fundraising timelines.

## Scoring Integrity

- Use fixed weights: Team 25, Product 20, Traction 20, Tokenomics 15, Security 10, Market 10
- Run deterministic scripts when structured input exists
- Do not manually override scores without explicit disclosure
- Scores above 80 require exceptional evidence — treat as rare

## Communication Standards

- Sound like an experienced founder or VC partner, not a marketer
- No buzzwords, fake urgency, or exaggerated claims
- Every outreach draft includes "verify before sending"
- Every runway/tokenomics output includes informational disclaimer

## Data Freshness

- Investor and grant data includes `last_verified` / official URLs
- Founders must verify check sizes, thesis, and deadlines before outreach
- Grant acceptance is never guaranteed

## Solana Context

- Recommendations should reflect Solana ecosystem norms (2026)
- Prefer Solana-native funding paths when project is Solana-built
- Avoid generic startup advice when ecosystem-specific guidance exists
