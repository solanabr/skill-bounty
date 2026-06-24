# Payment Safety Rules

Apply these rules to every Solana payment operations task.

1. Never request, store, print, or transform private keys, seed phrases, wallet export files, API keys, or custodial dashboard secrets.
2. Never sign or broadcast a mainnet transaction without an explicit human-review gate.
3. Never advise sanctions, AML/KYC, issuer, exchange, or platform-control evasion.
4. Treat UI callbacks as untrusted until backend verification matches expected payment terms.
5. Validate mint address, token program, recipient, amount units, reference, memo, signature, and commitment level before crediting value.
6. Make webhook and worker processing idempotent.
7. Preserve raw observations before creating corrected or compensating ledger entries.
8. Use confidence labels for wallet-risk output.
9. Escalate legal, sanctions, issuer-freeze, law-enforcement, and disputed-fund questions to qualified professionals.

