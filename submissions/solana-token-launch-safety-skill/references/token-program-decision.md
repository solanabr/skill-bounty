# Token Program Decision

Use this when choosing between the legacy SPL Token Program and Token-2022, or when reviewing a Token-2022 extension set.

## Decision Path

1. Default to the legacy SPL Token Program when the launch only needs a standard fungible token and broad wallet/exchange compatibility is the main goal.
2. Choose Token-2022 only when a specific extension solves a real launch requirement.
3. For every Token-2022 extension, record:
   - user-visible effect
   - wallet, indexer, custody, exchange, and AMM compatibility
   - upgrade/revocation controls
   - abuse case and mitigation
   - test evidence on devnet or a fork

## Extension Review Prompts

- **Transfer fees**: Is the fee disclosed? Who can withdraw withheld fees? Are exemptions or fee changes governed?
- **Transfer hooks**: What external program is invoked? What happens if it fails, upgrades, or is unavailable?
- **Default account state**: Can users receive tokens without manual enabling? Who controls account-state changes?
- **Permanent delegate**: Why is permanent override power needed? Is it compatible with user expectations?
- **Confidential transfers**: Are UX, auditability, compliance, and wallet support ready?
- **Metadata pointer / token metadata**: Is the metadata source stable? Who can update it?
- **Close mint**: Could the mint be closed in a way that breaks integrations?
- **Interest-bearing / scaled UI amount**: Are quoted balances, analytics, and accounting systems compatible?

## Red Flags

- "Use Token-2022 because it is newer" without a requirement.
- Transfer hook or permanent delegate with no governance and no user disclosure.
- Extension set selected before checking target wallets, DEXs, custodians, and explorers.
- Mainnet minting before rehearsing every extension path.

## Primary Sources

- Solana Token Extensions: https://solana.com/docs/tokens/extensions
- SPL Token-2022 program docs: https://www.solana-program.com/docs/token-2022
- SPL Token program docs: https://spl.solana.com/token
