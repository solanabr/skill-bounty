# /design-tokenomics

Runs a complete tokenomics design session for a Solana project.

## Usage

/design-tokenomics

## What this command does

1. Activates the tokenomics-architect agent
2. Interviews the founder (5 questions)
3. Designs allocation, vesting, emissions, and airdrop
4. Runs the full stress-test suite
5. Outputs the complete tokenomics document
6. Generates Streamflow vesting config

## Output

- `tokenomics-design.md` — Full tokenomics document
- `streamflow-config.ts` — Ready-to-deploy vesting contracts
- `risk-report.md` — Stress test results