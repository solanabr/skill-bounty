# Prelaunch Review Prompt

Use the Solana launch readiness skill to review this dApp before launch.

Inputs I can provide:

- public repo or selected files:
- sanitized `.env.example` or config notes:
- wallet flow screenshots:
- devnet/testnet transaction links:
- sanitized logs:
- architecture notes:
- intended launch cluster:

Rules:

- Do not ask for seed phrases, private keys, production wallet access, live treasury access, or real customer/user data.
- Do not run deploy, migration, mint, transfer, authority-change, or mainnet commands without explicit human approval.
- Do not present the result as a formal audit.

Return:

- critical launch blockers
- high/medium/low risks
- quick fixes
- questions for owner
- testnet readiness
- mainnet readiness
- next recommended milestone
