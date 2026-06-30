# Error Recovery

Error taxonomy, translation, and recovery actions for Solana dApp frontends. Covers Solana transaction error format, Anchor error parsing, Phantom wallet error codes, and the recovery action to provide for each error class.

---

## Error Sources

| Source | When it occurs | Error format |
|--------|---------------|--------------|
| **Wallet (Phantom)** | User rejects, wallet locked, double-request | `{ code: number, message: string }` |
| **RPC preflight** | `sendTransaction` preflight simulation fails | `SimulationResult` with `err`, `logs` |
| **On-chain failure** | Transaction lands but instruction fails | `meta.err` in `getTransaction` |
| **Confirmation timeout** | Transaction not included in block | No error — timeout/drop detection |

---

## Phantom Wallet Error Codes

| Code | Name | When | User-facing message | Recovery action |
|------|------|------|---------------------|-----------------|
| `4001` | User Rejected | User clicks "Cancel" in Phantom | "You declined the request." | Show non-judgmental retry button. Don't auto-retry. |
| `4100` | Unauthorized | User hasn't connected wallet yet | "Please connect your wallet first." | Prompt wallet connection. |
| `4900` | Disconnected | Phantom can't reach the network | "Wallet lost network connection." | Show network status, suggest retry when connection restores. |
| `-32000` | Invalid Input | Missing/invalid transaction params | "The transaction data was invalid." | Log to console for debugging. Don't show raw error to user. |
| `-32002` | Resource Busy | Another approval dialog is already open | "Please approve or reject the pending request in your wallet first." | Wait for user to resolve the existing popup. Don't queue. |
| `-32003` | Transaction Rejected | Phantom doesn't recognize the transaction | "The transaction was rejected by the wallet." | Log to console. May indicate malformed transaction. |
| `-32601` | Method Not Found | Wallet doesn't support the method | "This wallet doesn't support this feature." | Fall back to feature detection (see wallet-connection.md). |
| `-32603` | Internal Error | Phantom internal failure | "Something went wrong in the wallet." | Suggest restarting the wallet extension. |

### Handling Pattern

```typescript
function handleWalletError(err: { code: number; message: string }): {
  userMessage: string;
  recoveryAction: RecoveryAction;
} {
  const ERROR_MAP: Record<number, { userMessage: string; recoveryAction: RecoveryAction }> = {
    4001: {
      userMessage: 'Transaction was not approved.',
      recoveryAction: { type: 'retry', label: 'Try again' },
    },
    4100: {
      userMessage: 'Please connect your wallet first.',
      recoveryAction: { type: 'connect' },
    },
    4900: {
      userMessage: 'Wallet lost network connection. Please check your internet.',
      recoveryAction: { type: 'retry', label: 'Retry when reconnected', delayMs: 5_000 },
    },
    [-32002]: {
      userMessage: 'Please approve or reject the pending request in your wallet.',
      recoveryAction: { type: 'wait' },
    },
  };

  return ERROR_MAP[err.code] ?? {
    userMessage: 'Something went wrong. Please try again.',
    recoveryAction: { type: 'retry', label: 'Try again' },
  };
}
```

---

## Solana Transaction Error Format

Transaction errors appear in `simulationTransaction` results, `getSignatureStatuses`, `signatureSubscribe` notifications, and `getTransaction` metadata.

### Error Structure

```typescript
// Simple error (string variant)
type SimpleTxError = "BlockhashNotFound" | "AccountAlreadyLoaded" | "AccountInUse";

// Complex error (InstructionError)
type InstructionError = {
  InstructionError: [
    number,                    // Instruction index (0-based)
    string | { Custom: number } // Error type
  ];
};

// Example: { "InstructionError": [0, "InsufficientFunds"] }
// Example: { "InstructionError": [1, { "Custom": 6001 }] }
```

### Common Solana Error Strings

| Error string | Meaning | User message | Recovery action |
|-------------|---------|--------------|-----------------|
| `BlockhashNotFound` | Transaction blockhash expired | "The transaction expired. Please try again." | Resubmit with fresh blockhash |
| `AccountInUse` | Account already locked by another tx | "Another transaction is using this account. Please wait." | Wait and retry |
| `AccountLoadedTwice` | Same account loaded twice | "Transaction format error. Please contact support." | Log to console, don't retry |
| `InsufficientFundsForFee` | Not enough SOL for fee | "Insufficient SOL for transaction fee." | Link to faucet (devnet) or "Add SOL" |
| `InsufficientFundsForRent` | Not enough SOL for rent | "Insufficient SOL for account rent." | Show required amount + "Add SOL" |
| `InstructionError` | Program instruction failed | Parse with Anchor (see below) | Depends on specific error |

---

## Anchor Error Parsing

Anchor errors are the most common custom errors in Solana dApps. They appear as `InstructionError` with `{ Custom: <code> }`.

### Anchor Error Code Numbering

| Code range | Category | Example |
|-----------|----------|---------|
| 100-199 | Instruction errors | `InstructionDidNotDeserialize` (100) |
| 2000-2999 | Constraint errors | `ConstraintMut` (2000), `ConstraintSigner` (2001) |
| 3000-3999 | Account errors | `AccountNotInitialized` (3012), `AccountDiscriminatorMismatch` (3002) |
| 4100+ | Misc errors | `DeclaredProgramIdMismatch` (4100) |
| **6000+** | **Custom user errors** | First `#[error_code]` variant = 6000 |

### Parsing from Logs (Recommended)

Anchor writes structured error messages to program logs. Use `AnchorError.parse()` to extract full details:

```typescript
import { AnchorError, ProgramError } from '@coral-xyz/anchor';

try {
  await program.methods.myInstruction(args).rpc();
} catch (err) {
  // Try parsing as AnchorError (from logs — richer information)
  const anchorError = AnchorError.parse(err.logs);
  if (anchorError) {
    console.log(anchorError.error.errorCode.code);       // "AmountTooLarge"
    console.log(anchorError.error.errorCode.number);     // 6001
    console.log(anchorError.error.errorMessage);          // "Amount must be <= 100"
    console.log(anchorError.error.origin?.file);          // "programs/myprogram/src/lib.rs"
    console.log(anchorError.error.origin?.line);          // 11

    showUserError({
      message: anchorError.error.errorMessage,
      recoveryAction: getRecoveryForAnchorCode(anchorError.error.errorCode.code),
    });
    return;
  }

  // Try parsing as ProgramError (from error code)
  const idlErrors = buildIdlErrorMap(program.idl);
  const programError = ProgramError.parse(err, idlErrors);
  if (programError) {
    showUserError({
      message: programError.msg,
      recoveryAction: getRecoveryForAnchorCode(programError.code),
    });
    return;
  }

  // Untranslatable — show generic message
  showUserError({ message: 'Transaction failed. Please try again.' });
}
```

### Building the IDL Error Map

```typescript
function buildIdlErrorMap(idl: Idl): Map<number, string> {
  const errors = new Map<number, string>();
  if (idl.errors) {
    for (const e of idl.errors) {
      errors.set(e.code, e.msg);
    }
  }
  return errors;
}
```

### Parsing from Simulation Results

```typescript
function parseSimulationError(
  err: any,
  logs: string[] | null,
  idlErrors: Map<number, string>
): { message: string; recoveryAction: RecoveryAction } | null {
  if (!err) return null;

  // Check logs for AnchorError format first
  if (logs) {
    const anchorError = AnchorError.parse(logs);
    if (anchorError) {
      return {
        message: anchorError.error.errorMessage,
        recoveryAction: getRecoveryForAnchorCode(anchorError.error.errorCode.code),
      };
    }
  }

  // Check for InstructionError with Custom code
  if (err.InstructionError) {
    const [index, instructionError] = err.InstructionError;
    if (typeof instructionError === 'object' && instructionError.Custom !== undefined) {
      const errorCode = instructionError.Custom;
      const message = idlErrors.get(errorCode)
        ?? getLangErrorMessage(errorCode)
        ?? `Custom program error (code ${errorCode})`;
      return { message, recoveryAction: getRecoveryForCode(errorCode) };
    }
    if (typeof instructionError === 'string') {
      return {
        message: getInstructionErrorMessage(instructionError),
        recoveryAction: getRecoveryForInstructionError(instructionError),
      };
    }
  }

  // Simple error string
  if (typeof err === 'string') {
    return {
      message: getSimpleErrorMessage(err),
      recoveryAction: getRecoveryForSimpleError(err),
    };
  }

  return null;
}
```

---

## Recovery Action Per Error Class

| Error class | User message | Recovery action | UI element |
|-------------|--------------|-----------------|------------|
| **User rejected** (4001) | "Transaction was not approved." | Non-judgmental retry | [Try again] button |
| **Insufficient SOL** | "You need X more SOL for this transaction." | Link to faucet (devnet) or "Add SOL with card" | [Get SOL] link |
| **Blockhash expired** | "The transaction expired. Please try again." | Auto-resubmit with fresh blockhash | Auto-resubmit + [Cancel] |
| **Account in use** | "Another transaction is processing. Please wait." | Wait 3-5s and retry | Spinner + auto-retry |
| **Account not initialized** | "This account needs to be set up first." | Show setup flow | [Initialize account] button |
| **Unauthorized** (4100) | "Please connect your wallet." | Prompt connection | [Connect Wallet] button |
| **Wallet busy** (-32002) | "Please complete the request in your wallet." | Wait for existing popup | Info message only |
| **Custom Anchor error** (6000+) | From IDL `#[msg("...")]` | Depends on error — see below | Error text + context action |
| **Simulation failed** | "This transaction would fail: {reason}" | Show why, don't request signature | [Close] + fix suggestion |
| **Network error** (4900) | "Network connection lost." | Retry when reconnected | [Retry when ready] |
| **Dropped** | "Transaction not included in block." | Retry with higher fee | [Retry with higher fee] |

### Recovery Action Implementation

```typescript
type RecoveryAction =
  | { type: 'retry'; label?: string; delayMs?: number }
  | { type: 'connect' }
  | { type: 'wait' }
  | { type: 'link'; url: string; label: string }
  | { type: 'auto-resubmit' }
  | { type: 'none' };

function getRecoveryForAnchorCode(codeName: string): RecoveryAction {
  const RECOVERY_MAP: Record<string, RecoveryAction> = {
    InsufficientFunds: { type: 'link', url: 'https://faucet.solana.com', label: 'Get SOL (devnet)' },
    AccountNotInitialized: { type: 'retry', label: 'Initialize account' },
    Unauthorized: { type: 'connect' },
    ConstraintSigner: { type: 'retry', label: 'Reconnect wallet' },
  };
  return RECOVERY_MAP[codeName] ?? { type: 'retry', label: 'Try again' };
}

// Maps numeric custom program error codes to recovery actions.
// Extend CUSTOM_RECOVERY_MAP with your program's IDL error codes.
function getRecoveryForCode(errorCode: number): RecoveryAction {
  const CUSTOM_RECOVERY_MAP: Record<number, RecoveryAction> = {
    // Add program-specific codes here, e.g.:
    // 6001: { type: 'retry', label: 'Reduce amount and try again' },
  };
  return CUSTOM_RECOVERY_MAP[errorCode] ?? { type: 'retry', label: 'Try again' };
}

// Maps well-known Solana runtime instruction error names to user-readable messages.
function getLangErrorMessage(errorCode: number): string | null {
  const LANG_ERRORS: Record<number, string> = {
    1: 'Insufficient funds for transaction',
    2: 'Invalid instruction data',
    3: 'Invalid argument',
    4: 'Incorrect program ID',
    5: 'Missing required signature',
    6: 'Account already initialized',
    7: 'Account not initialized',
    8: 'Uninitialized account',
    9: 'Not enough account keys',
    10: 'Account borrowed outstanding',
    11: 'Account data size changed',
    12: 'Invalid account data',
  };
  return LANG_ERRORS[errorCode] ?? null;
}

// Maps instruction error type strings (from TransactionInstructionError) to messages.
function getInstructionErrorMessage(instructionError: string): string {
  const INSTRUCTION_ERRORS: Record<string, string> = {
    InsufficientFunds: 'Insufficient SOL for this transaction',
    InvalidInstructionData: 'Invalid instruction data',
    InvalidArgument: 'Invalid argument provided',
    IncorrectProgramId: 'Incorrect program ID',
    MissingRequiredSignature: 'Missing required signature',
    AccountAlreadyInitialized: 'Account already initialized',
    UninitializedAccount: 'Account not initialized',
    NotEnoughAccountKeys: 'Not enough account keys provided',
    AccountDataTooSmall: 'Account data too small',
    AccountNotRentExempt: 'Account not rent exempt',
    UnbalancedInstruction: 'Unbalanced instruction',
  };
  return INSTRUCTION_ERRORS[instructionError] ?? `Instruction error: ${instructionError}`;
}

// Maps instruction error type strings to recovery actions.
function getRecoveryForInstructionError(instructionError: string): RecoveryAction {
  const INSTRUCTION_RECOVERY: Record<string, RecoveryAction> = {
    InsufficientFunds: { type: 'link', url: 'https://faucet.solana.com', label: 'Get SOL (devnet)' },
    MissingRequiredSignature: { type: 'connect' },
    UninitializedAccount: { type: 'retry', label: 'Initialize account' },
    AccountNotRentExempt: { type: 'retry', label: 'Add SOL for rent' },
  };
  return INSTRUCTION_RECOVERY[instructionError] ?? { type: 'retry', label: 'Try again' };
}

// Maps simple error strings to user-readable messages.
function getSimpleErrorMessage(err: string): string {
  const SIMPLE_ERRORS: Record<string, string> = {
    'Transaction was not approved': 'Transaction was not approved',
    'User rejected the request': 'Transaction was not approved',
    'Wallet not found': 'Wallet extension not detected',
    'Attempt to connect to wallet failed': 'Could not connect to wallet',
  };
  return SIMPLE_ERRORS[err] ?? err;
}

// Maps simple error strings to recovery actions.
function getRecoveryForSimpleError(err: string): RecoveryAction {
  const SIMPLE_RECOVERY: Record<string, RecoveryAction> = {
    'Transaction was not approved': { type: 'retry', label: 'Try again' },
    'User rejected the request': { type: 'retry', label: 'Try again' },
    'Wallet not found': { type: 'link', url: 'https://phantom.app/', label: 'Get Phantom' },
    'Attempt to connect to wallet failed': { type: 'retry', label: 'Reconnect wallet' },
  };
  return SIMPLE_RECOVERY[err] ?? { type: 'retry', label: 'Try again' };
}
```

---

## Common Anchor Framework Errors

| Code | Name | Message | Recovery |
|------|------|---------|----------|
| 100 | InstructionMissing | "Instruction discriminator not provided" | Bug — log to console |
| 101 | InstructionFallbackNotFound | "Fallback functions not supported" | Bug — log to console |
| 102 | InstructionDidNotDeserialize | "Could not deserialize instruction" | Bug — check IDL version |
| 2000 | ConstraintMut | "A mut constraint was violated" | Account should be mutable — check logic |
| 2001 | ConstraintHasOne | "A has one constraint was violated" | Account relationship mismatch |
| 2002 | ConstraintSigner | "A signer constraint was violated" | Account must sign — reconnect wallet |
| 2003 | ConstraintOwner | "An owner constraint was violated" | Wrong program owns account |
| 2006 | ConstraintRentExempt | "A rent exemption constraint was violated" | Insufficient lamports for rent |
| 3001 | AccountDiscriminatorNotFound | "No discriminator found on account" | Account not initialized |
| 3002 | AccountDiscriminatorMismatch | "Discriminator mismatch" | Wrong account type passed |
| 3011 | AccountNotMutable | "Account is not mutable" | Account should be marked `mut` |
| 3012 | AccountNotInitialized | "Account expected to be initialized" | Initialize account first |
| 3017 | AccountOwnedByWrongProgram | "Owned by different program" | Check account derivation |

---

## @solana/kit Error Handling

`@solana/kit` provides typed `SolanaError` with numeric codes and refined context:

```typescript
import {
  isSolanaError,
  SOLANA_ERROR__TRANSACTION__EXCEEDS_SIZE_LIMIT,
  SOLANA_ERROR__TRANSACTION__SIGNATURES_MISSING,
  SOLANA_ERROR__FAILED_TO_SEND_TRANSACTION,
  SOLANA_ERROR__JSON_RPC__SERVER_ERROR_SEND_TRANSACTION_PREFLIGHT_FAILURE,
} from '@solana/kit';

try {
  await sendAndConfirm(signedTx, { commitment: 'confirmed' });
} catch (e) {
  if (isSolanaError(e, SOLANA_ERROR__JSON_RPC__SERVER_ERROR_SEND_TRANSACTION_PREFLIGHT_FAILURE)) {
    // Preflight simulation failed — walk the cause chain
    const cause = e.cause;
    if (isSolanaError(cause, SOLANA_ERROR__INSTRUCTION_ERROR__COMPUTATIONAL_BUDGET_EXCEEDED)) {
      showUserError({ message: 'Transaction ran out of compute budget.', recoveryAction: { type: 'none' } });
    }
    // Parse underlying Anchor/Solana error from cause
  } else if (isSolanaError(e, SOLANA_ERROR__TRANSACTION__EXCEEDS_SIZE_LIMIT)) {
    showUserError({
      message: 'Transaction too large. Consider using Address Lookup Tables.',
      recoveryAction: { type: 'retry', label: 'Retry with ALTs' },
    });
  } else if (isSolanaError(e, SOLANA_ERROR__TRANSACTION__SIGNATURES_MISSING)) {
    // Missing signatures — context.addresses tells you which
    console.error('Missing signatures for:', e.context.addresses);
  }
}
```

### Dev vs Prod Error Messages

In production (`__DEV__ = false`), `@solana/kit` strips error messages for bundle size. Only the numeric code remains. Decode offline:

```bash
npx @solana/errors decode -- 7050005
# Output: [Decoded] Solana error code #7050005 - Insufficient funds for fee
```

---

## Anti-Patterns

```typescript
// BAD: Showing raw error to user
catch (err) {
  alert(err.message);
  // "custom program error: 0x1771" — meaningless to users
}

// BAD: Generic "something went wrong" for all errors
catch (err) {
  alert('Something went wrong.');
  // User has no idea what to do next
}

// BAD: Auto-retrying user-rejected transactions
catch (err) {
  if (err.code === 4001) {
    await retry(); // ANNOYING — user said no!
  }
}

// GOOD: Parse error, show human-readable message, provide recovery action
catch (err) {
  const parsed = parseTransactionError(err, program.idl);
  showError({
    message: parsed.message,
    recoveryAction: parsed.recoveryAction,
  });
}
```

---

## Best Practices

- [ ] Map every error class to a human-readable message and a recovery action
- [ ] Parse Anchor errors from logs via `AnchorError.parse()` — richer than error code alone
- [ ] Build an IDL error map from `idl.errors` for custom program error lookup
- [ ] Never show raw error strings ("custom program error: 0x1771") to users
- [ ] Never auto-retry user-rejected transactions (code 4001) — respect the user's choice
- [ ] For insufficient SOL on devnet, link to `https://faucet.solana.com`
- [ ] For blockhash expiry, auto-resubmit with a fresh blockhash (see retry-dropped.md)
- [ ] Log unparsable errors to console for debugging, show generic message to user
- [ ] Use `isSolanaError(e, CODE)` for type-safe branching with `@solana/kit`
- [ ] Test error paths: user rejection, insufficient funds, wrong account, program error
