# Treasury Ops

Use this file for payout handoff, signer separation, monitoring, and operational controls around payment funds.

## Control Model

Separate these duties:

- Product admin: configures checkout products and prices.
- Engineering: deploys payment code and indexers.
- Support: reviews customer orders and evidence packets.
- Treasury approver: approves refunds, payouts, and sweeps.
- Signer: signs approved transactions.
- Auditor: reviews ledger and reconciliations.

One person may hold multiple roles in a small team, but the workflow should still record which role made each decision.

## Wallet And Environment Separation

- Use different wallets for development, staging, production receiving, refunds, and long-term treasury when practical.
- Keep devnet/testnet assets separate from mainnet assets.
- Do not reuse private keys between test and production.
- Document token mints per environment.
- Keep signer devices and operational dashboards out of customer-support tooling.

## Mainnet Human Gate

Require explicit human review before:

- First mainnet payment acceptance.
- Changing recipient wallet.
- Changing accepted mint or token program.
- Changing fee payer or sponsorship logic.
- Enabling Token-2022 transfer hooks, transfer fees, or confidential transfer paths.
- Sending refunds or payouts.
- Sweeping production funds.

## Monitoring

Monitor:

- Payment success rate.
- Pending orders by age bucket.
- Webhook duplicate rate and failure rate.
- RPC/indexer lag.
- Mismatched mint or token program attempts.
- Refund queue age.
- Treasury balance and sweep status.
- Manual override count.

## Treasury Handoff Packet

For a handoff, include:

- Receiving wallet and token account.
- Accepted mints and token programs.
- Daily sweep policy.
- Refund approval policy.
- Emergency pause owner.
- Support evidence template.
- Reconciliation export path.
- Known limitations and unresolved risks.

## Escalate

Escalate before action when:

- A sanctions, issuer-freeze, court order, law-enforcement, or regulatory signal appears.
- A customer requests fund return after a suspected scam.
- A signer device or dashboard credential may be compromised.
- Funds moved to the wrong address.

