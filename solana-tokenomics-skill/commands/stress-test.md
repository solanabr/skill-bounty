# /stress-test-tokenomics

Runs all 5 stress tests against an existing tokenomics design.

## Usage
/stress-test-tokenomics
Paste your current tokenomics table or describe it, and this command will:

1. Run supply shock audit (month-by-month unlocks)
2. Check death spiral risk (emissions vs. revenue)
3. Score whale concentration risk
4. Simulate airdrop dump scenario
5. Project 12-month circulating supply

Output: Risk Report with READY / NEEDS REVISION / REQUIRES REDESIGN verdict.