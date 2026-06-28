# Mainnet Launch Runbook

Use this when preparing or auditing a launch sequence.

## Phase 0: Design Freeze

- Freeze token program choice, decimals, supply model, metadata, extension list, authority map, and liquidity plan.
- Define go/no-go criteria.
- Assign one owner for each authority and verification step.

## Phase 1: Devnet Rehearsal

- Mint rehearsal token with final-like decimals and extension set.
- Run distribution sample.
- Create test liquidity or simulated market flow.
- Test wallet display, transfer, swap, and metadata rendering.
- Practice authority revoke or authority transfer transactions.

## Phase 2: Mainnet Preflight

- Verify repo, scripts, RPC endpoints, signer inventory, multisig threshold, and hardware wallet readiness.
- Confirm all transaction instructions and addresses in a dry-run checklist.
- Prepare public docs and incident communications.
- Confirm that no one is relying on screenshots instead of public keys and transaction signatures.

## Phase 3: Mainnet Execution

- Mint or initialize token.
- Set metadata.
- Mint final supply or execute controlled mint schedule.
- Create associated token accounts and distributions as planned.
- Create liquidity only after required authority state is verified.
- Save every transaction signature.

## Phase 4: Post-Launch Verification

- Re-read on-chain state for mint, authorities, supply, metadata, holders, and liquidity.
- Verify wallet/DEX/explorer display.
- Publish final launch report with public keys and transaction signatures.
- Start monitoring alerts.

## Go/No-Go Template

| Area | Required Evidence | Status |
| --- | --- | --- |
| Token program | Program ID and extension list reviewed | Pending |
| Authorities | Mint/freeze/update/extension authorities mapped | Pending |
| Metadata | URI, symbol, image, update authority verified | Pending |
| Supply | Allocation reconciles to total supply | Pending |
| Liquidity | Venue compatibility and LP custody documented | Pending |
| Monitoring | Alerts and incident owner ready | Pending |
