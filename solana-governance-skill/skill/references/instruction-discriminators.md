# Instruction Discriminators — decoding wrapped proposal bytes

A proposal's `InstructionData` is `{ programId, accounts: AccountMetaData[], data }`.
To explain it, identify the `programId`, read the leading discriminator bytes of `data`,
and map the `accounts` array to roles. These tables are **[VERIFIED]** for the common
high-risk programs. Anything not on an allowlist → treat as **unknown / potentially
malicious** until proven otherwise.

## BPF Upgradeable Loader — `BPFLoaderUpgradeab1e11111111111111111111111`

Discriminator = first **4 bytes, u32 little-endian**.

| u32 LE | Instruction | Risk | What to check |
|---|---|---|---|
| `3` (`03 00 00 00`) | **Upgrade** | 🔴 critical | Replaces program bytecode. `accounts[0]`=ProgramData must match the expected program; `accounts[2]`=buffer must be an **audited** buffer; upgrade authority = governance PDA. |
| `4` (`04 00 00 00`) | **SetAuthority** | 🔴 critical | Changes who can upgrade. If the new authority (`accounts[2]`) is not the governance PDA / known multisig, DAO control is lost **permanently**. |
| `7` (`07 00 00 00`) | SetAuthorityChecked | 🔴 critical | Same as SetAuthority, checked variant. |
| `5` (`05 00 00 00`) | Close | 🟠 high | Closes a buffer/program-data account. |

## SPL Token — `TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA` (and Token-2022)

Discriminator = first **1 byte (u8)**.

| u8 | Instruction | Risk | Notes |
|---|---|---|---|
| `3` | Transfer | 🟡 medium | Amount in `data[1..9]` (u64 LE). Authority is a signer account. |
| `12` (`0x0c`) | TransferChecked | 🟡 medium | Includes mint + decimals; prefer this for treasury transfers. |
| `7` | MintTo | 🟠 high | Mints new tokens — inflation. Check mint + authority. |
| `6` | **SetAuthority** | 🔴 critical | Changes mint/account authority. Sub-type matters ↓ |

SPL Token `AuthorityType` (byte after the instruction, for `SetAuthority`):
`MintTokens=0`, `FreezeAccount=1`, `AccountOwner=2`, `CloseAccount=3`.
`SetAuthority` + `MintTokens(0)` to an unknown address = 🔴 the ability to mint unlimited
supply is being handed away.

> Token-2022 (`TokenzQd…`) shares these discriminators but adds extensions (transfer
> hooks, permanent delegate, etc.). A **permanent delegate** or **transfer hook** on a
> treasury token is its own red flag — see `solana-dev`/`token-2022` for extension detail.

## System Program — `11111111111111111111111111111111`

Discriminator = first **4 bytes, u32 LE**: `CreateAccount=0`, `Assign=1`, **`Transfer=2`**
(lamports in `data[4..12]` u64 LE). A System `Transfer` from the native treasury PDA is
the normal way a DAO sends **SOL**.

## Anchor programs (most modern Solana programs)

Discriminator = **first 8 bytes** = `sha256("global:<snake_case_ix_name>")[0..8]`.
To decode: fetch the program's IDL (e.g. `anchor idl fetch <programId>` or Anchor's
on-chain IDL account), match the 8-byte discriminator to an instruction, then decode
args/accounts from the IDL. If no IDL is available, you can only identify the program,
not the action — **say so explicitly** rather than guessing.

## Decode procedure

1. Map `programId` → known program (tables above) or look it up. Unknown ⇒ flag.
2. Read the discriminator at the correct width (1 byte SPL Token, 4 bytes
   System/BPF-loader-u32, 8 bytes Anchor).
3. Decode the operands from `data` per the program's schema (or IDL for Anchor).
4. Map each `AccountMetaData` to a role; note `isSigner`/`isWritable`. The governance
   PDA will be the signer for the proposal's CPIs.
5. Output: program name, action, human-readable effect, and a risk label. Cross-check
   against the red-flag list in `proposal-analysis.md`.

> **[VERIFY]** specific program IDs and any program not in these tables before asserting
> behavior. Discriminators above are stable; third-party program semantics are not.
