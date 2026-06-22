# Security and Compliance Guardrails

Use this file to identify payment security, custody, token account, and compliance risks. This is engineering guidance, not legal advice.

## Key and Authority Rules

- Never store private keys, seed phrases, or treasury authority keys in source code.
- Use environment secret managers or custody providers for production keys.
- Separate read-only monitoring credentials from transaction signing authority.
- Use per-environment keys for devnet, staging, and production.
- Rotate webhook secrets and API keys after suspected exposure.
- Require explicit approval controls for treasury movement and refunds.

## Token Account Safety

Check:

- Expected token mint.
- Expected decimals.
- Destination account owner.
- Associated token account derivation when applicable.
- Close authority and freeze authority risks for custom tokens.
- Transfer fee or token extension behavior if using Token-2022 assets.

## Program and Escrow Considerations

If payment flow uses a custom program or escrow:

- Define who can initialize, settle, cancel, and refund.
- Test all authority checks.
- Emit events that are sufficient for reconciliation.
- Include replay and duplicate settlement tests.
- Keep admin upgrade authority policy explicit.

## PII and Support Data

Do not put private customer data on-chain.

Recommended split:

- On-chain: reference, destination, amount, mint, signature.
- App database: invoice id, customer id, support metadata, fulfillment state.
- Support tools: searchable but access-controlled customer records.

## Compliance Handoff

Flag these as human review items:

- Tax reporting.
- Sanctions screening.
- KYC/KYB requirements.
- Custody classification.
- Refund law and consumer rights.
- Jurisdiction-specific money transmission questions.

## Abuse Cases

Review for:

- Reusing payment references.
- Settling with wrong token mint.
- Duplicate webhook causing duplicate fulfillment.
- Refund to attacker-supplied address.
- Operator account takeover.
- Underpayment accepted as full payment.
- Expired invoice paid after price movement.
- Fake explorer screenshot accepted as proof.

## Security Review Output

When asked for a review, return:

- Blocking issues.
- Exploit or failure scenario.
- Required code, schema, or process fix.
- Test to prove the fix.
- Residual operational risk.

