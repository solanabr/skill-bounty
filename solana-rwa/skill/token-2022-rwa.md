# Token-2022 / Token Extensions for RWA

Token-2022 (program id `TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb`) is the standard for any RWA that needs compliance, privacy, or yield behavior baked into the token itself. Legacy SPL Token (`TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA`) has no room for these — choose Token-2022 for essentially every regulated asset.

> **One-way door**: the token program and its extension *set* are fixed at mint creation. You cannot add an extension to a live mint, and you cannot move a mint from legacy → Token-2022. Pick the full extension set before you deploy.

---

## Decision matrix — which extension for which need

| RWA need | Extension | What it does | Notes |
|----------|-----------|--------------|-------|
| Only KYC'd / allowlisted wallets may transfer | **Transfer Hook** | Calls your program on every transfer; you approve or abort | The workhorse of compliant RWA. See [compliance-gating.md](compliance-gating.md) |
| Accounts must be approved before they can hold | **Default Account State = Frozen** | New token accounts start frozen; issuer thaws after onboarding | Pairs with Transfer Hook; "approve-to-hold" |
| Issuer can claw back / force-transfer | **Permanent Delegate** | A fixed authority can transfer/burn from *any* account of this mint | Required for court orders, error correction, redemptions. High-trust — disclose it |
| Private balances/amounts | **Confidential Transfer** | Encrypted balances; amounts hidden, auditor key optional | Heavier UX; use when investor privacy is a hard requirement |
| Yield-accruing units (e.g. tokenized T-bill) | **Interest-Bearing** | UI amount accrues at a set rate; *display only*, not new tokens | Great for funds that report NAV growth; doesn't mint |
| On-chain disclosures / asset metadata | **Metadata Pointer + Token Metadata** | Self-describing mint: name, symbol, URI to offering docs | Point the URI at immutable disclosure docs |
| Cap supply hard | **Mint Close Authority** / fixed authority | Operational hygiene | Revoke mint authority once supply is final |
| Non-transferable (soulbound) attestation | **Non-Transferable** | Token can't move once held | For accreditation badges, not the asset itself |
| Fee on transfer (e.g. redemption fee) | **Transfer Fee** | Protocol-level bps fee withheld on transfer | Use sparingly; interacts with distributions |

**Don't over-extend.** Each extension adds account size, CU, and SDK friction, and some combinations interact (Transfer Fee + Transfer Hook both run on transfer; Confidential Transfer + Transfer Hook has constraints). Choose the minimum set that enforces your compliance requirements, and write down *why* each one is present.

---

## Canonical compliant-RWA mint

For most regulated assets the set is: **Transfer Hook** (allowlist) + **Default Account State = Frozen** (approve-to-hold) + **Permanent Delegate** (clawback) + **Metadata Pointer** (disclosures). Here is the correct creation order — extension init instructions go **after** the account is created and **before** `initializeMint2`; the *metadata value* is written **after** `initializeMint2`.

```typescript
import {
  Connection, Keypair, SystemProgram, Transaction, sendAndConfirmTransaction,
} from "@solana/web3.js";
import {
  ExtensionType, TOKEN_2022_PROGRAM_ID, getMintLen, AccountState,
  createInitializeMintInstruction,
  createInitializeTransferHookInstruction,
  createInitializeDefaultAccountStateInstruction,
  createInitializePermanentDelegateInstruction,
  createInitializeMetadataPointerInstruction,
  TYPE_SIZE, LENGTH_SIZE,
} from "@solana/spl-token";
import {
  createInitializeInstruction as createInitializeMetadataInstruction,
  pack, TokenMetadata,
} from "@solana/spl-token-metadata";

export async function createCompliantRwaMint(
  connection: Connection,
  payer: Keypair,
  mint: Keypair,
  opts: {
    decimals: number;
    mintAuthority: PublicKey;       // issuer
    freezeAuthority: PublicKey;     // issuer / transfer agent (needed to thaw)
    permanentDelegate: PublicKey;   // clawback authority (ideally a multisig)
    transferHookProgramId: PublicKey;
    metadata: { name: string; symbol: string; uri: string };
  },
) {
  // 1. Size the mint for the chosen extensions (metadata is variable-length → add it separately)
  const extensions = [
    ExtensionType.TransferHook,
    ExtensionType.DefaultAccountState,
    ExtensionType.PermanentDelegate,
    ExtensionType.MetadataPointer,
  ];
  const mintLen = getMintLen(extensions);

  const metadata: TokenMetadata = {
    mint: mint.publicKey,
    name: opts.metadata.name,
    symbol: opts.metadata.symbol,
    uri: opts.metadata.uri,           // immutable disclosure docs (e.g. IPFS / Arweave)
    additionalMetadata: [],
  };
  const metadataLen = TYPE_SIZE + LENGTH_SIZE + pack(metadata).length;

  const lamports = await connection.getMinimumBalanceForRentExemption(mintLen + metadataLen);

  const tx = new Transaction().add(
    // 2. Create the mint account, owned by Token-2022, sized for the fixed extensions
    SystemProgram.createAccount({
      fromPubkey: payer.publicKey,
      newAccountPubkey: mint.publicKey,
      space: mintLen,
      lamports,
      programId: TOKEN_2022_PROGRAM_ID,
    }),
    // 3. Init each fixed-size extension BEFORE initializeMint2
    createInitializeMetadataPointerInstruction(
      mint.publicKey, opts.mintAuthority, mint.publicKey, TOKEN_2022_PROGRAM_ID,
    ),
    createInitializeTransferHookInstruction(
      mint.publicKey, opts.mintAuthority, opts.transferHookProgramId, TOKEN_2022_PROGRAM_ID,
    ),
    createInitializeDefaultAccountStateInstruction(
      mint.publicKey, AccountState.Frozen, TOKEN_2022_PROGRAM_ID,
    ),
    createInitializePermanentDelegateInstruction(
      mint.publicKey, opts.permanentDelegate, TOKEN_2022_PROGRAM_ID,
    ),
    // 4. Initialize the mint itself
    createInitializeMintInstruction(
      mint.publicKey, opts.decimals, opts.mintAuthority, opts.freezeAuthority, TOKEN_2022_PROGRAM_ID,
    ),
    // 5. Write metadata value AFTER initializeMint2 (it writes into the mint via the metadata interface)
    createInitializeMetadataInstruction({
      programId: TOKEN_2022_PROGRAM_ID,
      metadata: mint.publicKey,
      updateAuthority: opts.mintAuthority,
      mint: mint.publicKey,
      mintAuthority: opts.mintAuthority,
      name: metadata.name,
      symbol: metadata.symbol,
      uri: metadata.uri,
    }),
  );

  return sendAndConfirmTransaction(connection, tx, [payer, mint]);
}
```

**Why this order matters.** Fixed-size extensions (`TransferHook`, `DefaultAccountState`, `PermanentDelegate`, `MetadataPointer`) must be initialized while the mint is still uninitialized — after `initializeMint2` they will fail. The Token Metadata *value* is the opposite: it is written through the metadata interface using the mint authority, so it must come **after** `initializeMint2`. Getting this wrong is the most common Token-2022 mint failure.

---

## Holding & minting under Default-Frozen

With `DefaultAccountState = Frozen`, every freshly created ATA is frozen. The onboarding flow is:

1. Investor (or issuer) creates the ATA with `createAssociatedTokenAccountIdempotentInstruction` (program `TOKEN_2022_PROGRAM_ID`).
2. Off-chain KYC completes; the wallet is added to the allowlist (see [compliance-gating.md](compliance-gating.md)).
3. Issuer/transfer-agent **thaws** the account: `createThawAccountInstruction(ata, mint, freezeAuthority, [], TOKEN_2022_PROGRAM_ID)`.
4. Only now can the account receive/hold/transfer (and the transfer hook still runs on every move).

To **freeze** on offboarding or sanction: `createFreezeAccountInstruction(...)`. To **claw back** via permanent delegate: `createTransferCheckedInstruction` (or `createBurnCheckedInstruction`) signed by the permanent delegate, which bypasses the holder's authority.

---

## Reading what a mint actually has

Always inspect an unfamiliar RWA mint before integrating — extensions change transfer behavior:

```typescript
import { getMint, getMintLen, getTransferHook, getPermanentDelegate,
         getDefaultAccountState, TOKEN_2022_PROGRAM_ID } from "@solana/spl-token";

const mintInfo = await getMint(connection, mintPubkey, "finalized", TOKEN_2022_PROGRAM_ID);
const hook = getTransferHook(mintInfo);          // null or { programId, authority }
const delegate = getPermanentDelegate(mintInfo); // null or { delegate, ... }
const defState = getDefaultAccountState(mintInfo);
```

If a mint has a transfer hook, **every** transfer must include the hook program's extra account metas — use `createTransferCheckedWithTransferHookInstruction` (it resolves them for you) instead of plain `createTransferCheckedInstruction`. This matters enormously for distributions: see [distributions.md](distributions.md).

---

## Pitfalls

- **Distributions to a hooked mint** must use the transfer-hook-aware transfer instruction, and every recipient must be allowlisted/thawed or the transfer aborts. Snapshot logic must account for frozen/non-allowlisted holders.
- **ATA program**: Token-2022 ATAs are derived with `TOKEN_2022_PROGRAM_ID` — passing the legacy program id silently derives the wrong address.
- **Decimals**: match the asset's natural precision (USD-denominated debt → 6; fractional real estate → choose deliberately). You cannot change decimals later.
- **Revoke mint authority** once the asset supply is finalized, unless the asset is genuinely open-supply (e.g. a fund that issues/redeems continuously).
- **Confidential Transfer + auditing**: if regulators need visibility, configure an auditor ElGamal key at mint init — you cannot retrofit auditability onto confidential balances.

## Resources
- Token Extensions overview: https://solana.com/docs/tokens/extensions
- Transfer Hook guide: https://solana.com/developers/guides/token-extensions/transfer-hook
- `@solana/spl-token` (JS): https://github.com/solana-program/token-2022
- Token-2022 RWA primer (QuillAudits): https://www.quillaudits.com/research/rwa-development/non-evm-standards/solana-token-2022
