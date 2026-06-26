# Responsible DeFi Rules (Rust / Anchor)

These rules apply automatically when working on Solana DeFi protocol code.
Load from: `~/.claude/skills/responsible-defi/rules/rust.md`

---

## Admin Key Rules

- Never accept a `Signer` as an admin authority without checking if it's a multisig PDA
- Never write privileged instructions (fee changes, pauses, liquidity moves) without a corresponding timelock pattern
- Always emit an event from every privileged instruction — no silent state changes
- Admin-settable parameters MUST have compile-time upper bounds (`pub const MAX_*`)
- Never use `constraint = authority.key() == config.admin` with a single-key signer on mainnet code — require multisig PDA

## Oracle Rules

- Never use pool reserve ratios (`reserve_a / reserve_b`) directly as price inputs to collateral or liquidation logic
- Always validate `publishTime` / `min_response_timestamp` when reading any oracle feed
- Always check confidence interval (`price.conf`) before using Pyth prices — reject wide-spread prices
- Dual oracle validation is required for any lending/collateral decision
- Use the conservative (lower) price when cross-validating two oracle sources

## Token Rules

- Never write a `withdraw_all` or `drain` instruction callable by a single admin EOA
- Vesting account seeds MUST include `[b"vesting", mint, beneficiary]` — never just beneficiary
- `is_revocable = false` is the correct default; revocable vesting requires an explicit reason in code comments
- No instruction should allow a beneficiary to modify their own vesting schedule parameters

## Slippage Rules

- Every swap instruction MUST have a `min_amount_out: u64` parameter enforced on-chain
- Reject `min_amount_out == 0` — require explicit non-zero value or a separate zero-slippage acknowledgment flag
- Liquidation instructions on MEV-sensitive protocols MUST use commit-reveal or equivalent
- Always include a `deadline: i64` parameter on time-sensitive swap/order instructions

## Transparency Rules

- Protocol fee recipient MUST be a `Pubkey` field in an on-chain config account — not a hardcoded address
- ProtocolConfig PDA seeds should be `[b"config"]` for predictability and discoverability
- Every change to fee rate, fee recipient, admin, or pause state MUST emit an on-chain event
- SDK must expose a `getProtocolConfig()` or equivalent function

## Upgrade Rules

- Never ship mainnet code with a single EOA as upgrade authority — require at minimum a multisig
- Upgrade timelock MUST be ≥ 48h for mainnet protocols with user funds
- Audit report MUST reference the deployed program ID and SHA256 of deployed bytecode
- Always verify `solana program show <ID>` output is correct before launch

## General DeFi Patterns

- Checked arithmetic everywhere — use `.checked_add()`, `.checked_mul()` etc. Never `as u64` after math on large values
- Emit events before returning `Ok(())` — not after, so event is always captured even if subsequent logic is refactored
- Never use `msg!()` as a substitute for `emit!()` for privileged actions — `msg!` is not indexed
