# Client-Side Error Decoding

Patterns for catching, decoding, and displaying Solana errors in TypeScript and React applications.

---

## Quick Reference

```typescript
// web3.js v1 — catch + extract raw error
import { SendTransactionError } from "@solana/web3.js";

try {
  const sig = await sendAndConfirmTransaction(connection, tx, [payer]);
} catch (e) {
  const msg = (e as SendTransactionError).message;
  // "Transaction simulation failed: Error processing Instruction 0: custom program error: 0x1770"
}

// Anchor — decode structured error
import { AnchorError } from "@anchor-lang/core";

try {
  await program.methods.deposit(amount).accounts(accounts).rpc();
} catch (e) {
  if (e instanceof AnchorError) {
    console.log(e.error.errorCode);    // "ConstraintSeeds"
    console.log(e.error.errorMessage); // "A seeds constraint was violated"
  }
}

// Simulation — check for errors before sending
const sim = await connection.simulateTransaction(tx);
if (sim.value.err) {
  console.error("Would fail:", sim.value.err);
  console.error("Logs:", sim.value.logs?.join("\n"));
}
```

---

## web3.js v1 Error Handling

`sendAndConfirmTransaction` throws `SendTransactionError` on failure. The `.message` contains the raw RPC error string:

```typescript
import { sendAndConfirmTransaction, SendTransactionError } from "@solana/web3.js";

async function sendSafe(connection, tx, signers): Promise<string | null> {
  try {
    return await sendAndConfirmTransaction(connection, tx, signers, {
      commitment: "confirmed",
    });
  } catch (e) {
    const msg = (e as SendTransactionError).message;
    console.error("Transaction failed:", msg);
    return null;
  }
}
```

### Parsing the Error Message

The `.message` string follows a predictable format. Extract the error code:

```typescript
type ParsedError = { type: string; code: number | null; raw: string };

function parseError(message: string): ParsedError {
  // "custom program error: 0x1770" → code 6000
  const customMatch = message.match(/custom program error: (0x[0-9a-fA-F]+)/);
  if (customMatch) {
    return { type: "custom", code: parseInt(customMatch[1], 16), raw: message };
  }
  // "Error processing Instruction 0: InsufficientFundsForRent"
  const namedMatch = message.match(/Instruction \d+: (\w+)/);
  if (namedMatch) {
    return { type: namedMatch[1], code: null, raw: message };
  }
  return { type: "unknown", code: null, raw: message };
}

// Usage
const parsed = parseError((e as SendTransactionError).message);
if (parsed.type === "custom" && parsed.code !== null && parsed.code >= 6000) {
  const variantIndex = parsed.code - 6000;
  // Look up variantIndex in the program's #[error_code] enum
  console.log(`Anchor error variant #${variantIndex}`);
}
```

### Retry on Blockhash Expiration

Transaction-level errors throw a plain `Error`, not `SendTransactionError`:

```typescript
async function sendWithRetry(connection, tx, signers) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await sendAndConfirmTransaction(connection, tx, signers);
    } catch (e) {
      const msg = (e as Error).message.toLowerCase();
      if (msg.includes("blockhash not found") || msg.includes("expired")) {
        const { blockhash } = await connection.getLatestBlockhash();
        tx.recentBlockhash = blockhash;
        continue;
      }
      throw e;
    }
  }
}
```

---

## Anchor Error Decoding

### The AnchorError Class

When using `program.methods.x().rpc()`, Anchor wraps failures in `AnchorError` with structured fields:

```typescript
import { AnchorError } from "@anchor-lang/core";

async function callWithDecode(program, method, args, accounts) {
  try {
    return await program.methods[method](...args).accounts(accounts).rpc();
  } catch (e) {
    if (e instanceof AnchorError) {
      // e.error.errorCode   → "ConstraintSeeds"
      // e.error.errorMessage → "A seeds constraint was violated"
      // e.error.errorOrigin → "Vault::deposit" (optional)
      // e.program           → PublicKey of the failing program
      throw new Error(`${e.error.errorCode}: ${e.error.errorMessage}`);
    }
    throw e; // non-Anchor error, rethrow
  }
}
```

### Decode Custom(N) With the IDL

When errors come through wallet-adapter's `sendTransaction` (not `program.rpc()`), decode using the program IDL:

```typescript
import  { Idl } from "@anchor-lang/core";

function customCodeToError(idl: Idl, code: number): { name: string; msg: string } | null {
  if (!idl.errors) return null;
  const idx = code - 6000;
  const def = idl.errors[idx];
  if (!def) return null;
  return { name: def.name, msg: def.msg ?? "" };
}

// Usage with the parsed error from sendAndConfirmTransaction
const parsed = parseError((e as SendTransactionError).message);
if (parsed.type === "custom" && parsed.code !== null) {
  const decoded = customCodeToError(idl, parsed.code);
  if (decoded) {
    console.error(`${decoded.name}: ${decoded.msg}`);
  }
}
```

---

## Transaction Simulation

### Simulate Before Sending

Simulation catches errors without spending fees and provides CU estimates:

```typescript
import { Transaction, PublicKey, Connection, ComputeBudgetProgram } from "@solana/web3.js";

type SimResult = {
  willFail: boolean;
  error: string | null;
  logs: string[];
  cuEstimate: number;
};

async function simulateTx(
  connection: Connection, tx: Transaction
): Promise<SimResult> {
  const sim = await connection.simulateTransaction(tx);
  return {
    willFail: sim.value.err !== null,
    error: sim.value.err ? JSON.stringify(sim.value.err) : null,
    logs: sim.value.logs ?? [],
    cuEstimate: sim.value.unitsConsumed ?? 0,
  };
}

// Development guard: never send a failing tx
const result = await simulateTx(connection, tx);
if (result.willFail) {
  console.error("Simulation failed:", result.error);
  console.error("Program logs:", result.logs.slice(-5).join("\n"));
  return;
}
// Add 20% CU buffer and send

tx.add(ComputeBudgetProgram.setComputeUnitLimit({
  units: Math.ceil(result.cuEstimate * 1.2),
}));
```

### Extract Anchor Errors From Simulation Logs

Simulation `logs` contain the same output as `solana logs`. Parse for Anchor annotations:

```typescript
function findAnchorErrorInLogs(logs: string[]): { code: string; file?: string; line?: number } | null {
  for (const line of logs) {
    const m = line.match(
      /AnchorError thrown in (.+):(\d+)\. Error Code: (\w+)/
    );
    if (m) return { file: m[1], line: parseInt(m[2]), code: m[3] };

    const g = line.match(
      /AnchorError occurred\. Error Code: (\w+)\. Error Number: (\d+)/
    );
    if (g) return { code: g[1] };
  }
  return null;
}

const anchorErr = findAnchorErrorInLogs(result.logs);
if (anchorErr) {
  console.error(`Anchor error: ${anchorErr.code} at ${anchorErr.file}:${anchorErr.line}`);
}
```

---

## React / Wallet-Adapter Patterns

### Error State Component

```typescript
import { useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Transaction } from "@solana/web3.js";

const ERROR_MAP: Record<string, string> = {
  "custom program error: 0x1770": "Insufficient balance.",
  "custom program error: 0x1772": "Not authorized.",
  "ConstraintSeeds": "Configuration mismatch. Refresh and retry.",
  "ConstraintSigner": "Please approve in your wallet.",
  "blockhash not found": "Transaction expired. Try again.",
  "TransactionExpiredBlockheightExceeded": "Transaction took too long. Try again.",
  "User rejected the request": "Transaction cancelled.",
  "insufficient lamports": "Insufficient SOL balance.",
};

function friendly(message: string): string {
  for (const [key, val] of Object.entries(ERROR_MAP)) {
    if (message.includes(key)) return val;
  }
  return `Transaction failed.`;
}

export function SendButton({ instruction }: { instruction: Transaction }) {
  const { publicKey, sendTransaction } = useWallet();
  const { connection } = useConnection();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    if (!publicKey) { setError("Connect wallet first"); return; }
    setLoading(true);
    setError(null);
    try {
      const tx = new Transaction().add(instruction);
      const sig = await sendTransaction(tx, connection);
      await connection.confirmTransaction(sig, "confirmed");
    } catch (e) {
      const raw = (e as Error).message;
      console.error("Raw error:", raw); // always log the original
      setError(friendly(raw));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <button onClick={handleClick} disabled={loading}>
        {loading ? "Sending..." : "Send"}
      </button>
      {error && <div className="error-banner">{error}</div>}
    </div>
  );
}
```

### useMutation Pattern

```typescript
import { Transaction } from "@solana/web3.js";
import { useMutation } from "@tanstack/react-query";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { AnchorError } from "@anchor-lang/core";

function useSendTx() {
  const { publicKey, sendTransaction } = useWallet();
  const { connection } = useConnection();

  return useMutation({
    mutationFn: async (tx: Transaction) => {
      if (!publicKey) throw new Error("Wallet not connected");
      const sig = await sendTransaction(tx, connection);
      await connection.confirmTransaction(sig, "confirmed");
      return sig;
    },
  });
}

// In component:
function TxForm() {
  const mutation = useSendTx();
  const tx = new Transaction();
  return (
    <div>
      <button onClick={() => mutation.mutate(tx)} disabled={mutation.isPending}>
        Send
      </button>
      {mutation.isError && (
        <div className="error">
          {mutation.error instanceof AnchorError
            ? `${mutation.error.error.errorCode}: ${mutation.error.error.errorMessage}`
            : friendly(mutation.error.message)}
        </div>
      )}
    </div>
  );
}
```

---

## Key Rules

1. **Always wrap `.rpc()` / `sendAndConfirmTransaction` in try/catch** — unhandled rejections crash the UI.
2. **Simulate before sending in development** — catches errors faster, costs nothing, gives CU estimates.
3. **Log the raw error message** — user-friendly mapping loses detail. Always log the original.
4. **Check `instanceof AnchorError` before accessing `.error`** — non-Anchor programs and wallet errors throw plain Errors.
5. **Never display raw error codes to users** — always map through a friendly layer.