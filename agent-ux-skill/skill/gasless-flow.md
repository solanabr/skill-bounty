# Gasless Transaction Flow — Fee Payer & Relay Architecture

You are guiding the user through implementing **gasless transactions** for
their Solana dApp — where end-users do not need SOL to pay transaction fees.
This is critical for onboarding Web2 users who may not hold any SOL.

---

## Step 1 — Choose an Approach

Present these three approaches and help the user decide:

| Approach              | Complexity | Cost Model         | Best For                          |
|-----------------------|------------|--------------------|-----------------------------------|
| **Server-side fee payer** | Low    | You pay all fees   | Small user base, high-value txns  |
| **Octane relay**          | Medium | Flexible           | Token-based fee payment           |
| **Session keys**          | High   | Users pre-approve  | Gaming, high-frequency dApps      |

Ask the user: **"Which approach fits your use case?"** Default to the
**server-side fee payer** for simplicity.

---

## Step 2 — Server-Side Fee Payer Implementation

### 2.1 Architecture Overview

```
┌──────────┐     1. Build unsigned tx     ┌──────────┐
│  Client   │ ──────────────────────────► │  Server   │
│ (Browser) │                              │ (API)     │
│           │ ◄────────────────────────── │           │
│           │   2. Return partially        │  Has fee  │
│           │      signed tx (fee payer)   │  payer KP │
│           │                              └──────────┘
│           │  3. User signs (wallet)
│           │  4. Send fully signed tx
│           │     to RPC
└──────────┘
```

### 2.2 Server Endpoint (Node.js / Express)

```typescript
// server/api/sponsor-transaction.ts
import express from "express";
import {
  Connection,
  Keypair,
  VersionedTransaction,
  TransactionMessage,
} from "@solana/web3.js";
import bs58 from "bs58";

const FEE_PAYER = Keypair.fromSecretKey(
  bs58.decode(process.env.FEE_PAYER_PRIVATE_KEY!),
);
const connection = new Connection(process.env.RPC_URL!, "confirmed");

const router = express.Router();

// Rate limiting: max 10 sponsored txns per wallet per hour
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(wallet: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(wallet);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(wallet, { count: 1, resetAt: now + 3_600_000 });
    return true;
  }
  if (entry.count >= 10) return false;
  entry.count++;
  return true;
}

router.post("/sponsor-transaction", async (req, res) => {
  try {
    const { serializedTransaction, userWallet } = req.body;

    if (!serializedTransaction || !userWallet) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    // Rate limit check
    if (!checkRateLimit(userWallet)) {
      return res.status(429).json({ error: "Rate limit exceeded. Try again later." });
    }

    // Deserialize the transaction
    const txBuffer = Buffer.from(serializedTransaction, "base64");
    const transaction = VersionedTransaction.deserialize(txBuffer);

    // Verify the fee payer is set to our server's fee payer
    // (the client should have built the tx with our fee payer pubkey)
    // Security: validate instructions are for the expected program
    // to prevent abuse.

    // Sign with fee payer
    transaction.sign([FEE_PAYER]);

    // Return partially signed transaction for user to co-sign
    const signedBytes = transaction.serialize();

    return res.json({
      signedTransaction: Buffer.from(signedBytes).toString("base64"),
      feePayerBalance: await connection.getBalance(FEE_PAYER.publicKey),
    });
  } catch (err) {
    console.error("Sponsor transaction error:", err);
    return res.status(500).json({ error: "Failed to sponsor transaction" });
  }
});

export default router;
```

### 2.3 Client-Side Integration (React)

```tsx
// hooks/useGaslessTransaction.ts
"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import {
  TransactionMessage,
  VersionedTransaction,
  PublicKey,
  type TransactionInstruction,
} from "@solana/web3.js";
import { useCallback } from "react";
import { useTransactionToast } from "../components/TransactionToast";

// The fee payer's public key — must match the server's keypair
const FEE_PAYER_PUBKEY = new PublicKey(
  process.env.NEXT_PUBLIC_FEE_PAYER_PUBKEY!,
);

interface GaslessOptions {
  instructions: TransactionInstruction[];
  onSuccess?: (signature: string) => void;
  onError?: (error: Error) => void;
}

export function useGaslessTransaction() {
  const { connection } = useConnection();
  const { publicKey, signTransaction } = useWallet();
  const toast = useTransactionToast();

  const sendGasless = useCallback(
    async ({ instructions, onSuccess, onError }: GaslessOptions) => {
      if (!publicKey || !signTransaction) {
        throw new Error("Wallet not connected or does not support signing");
      }

      toast.start();

      try {
        // 1. Build unsigned transaction with server's fee payer
        const { blockhash, lastValidBlockHeight } =
          await connection.getLatestBlockhash("confirmed");

        const messageV0 = new TransactionMessage({
          payerKey: FEE_PAYER_PUBKEY, // Fee payer is the server
          recentBlockhash: blockhash,
          instructions,
        }).compileToV0Message();

        const transaction = new VersionedTransaction(messageV0);

        // 2. Send to server for fee payer signature
        const response = await fetch("/api/sponsor-transaction", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            serializedTransaction: Buffer.from(
              transaction.serialize(),
            ).toString("base64"),
            userWallet: publicKey.toBase58(),
          }),
        });

        if (!response.ok) {
          const err = await response.json();
          throw new Error(err.error ?? "Server sponsorship failed");
        }

        const { signedTransaction } = await response.json();

        // 3. Deserialize server-signed tx and co-sign with user wallet
        const serverSignedTx = VersionedTransaction.deserialize(
          Buffer.from(signedTransaction, "base64"),
        );

        toast.sending();
        const userSignedTx = await signTransaction(serverSignedTx);

        // 4. Send the fully signed transaction
        const signature = await connection.sendRawTransaction(
          userSignedTx.serialize(),
          { skipPreflight: false },
        );

        toast.confirming(signature);

        await connection.confirmTransaction(
          { signature, blockhash, lastValidBlockHeight },
          "confirmed",
        );

        toast.confirmed();
        onSuccess?.(signature);
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        toast.fail(error);
        onError?.(error);
      }
    },
    [publicKey, signTransaction, connection, toast],
  );

  return { sendGasless };
}
```

### 2.4 Usage Example

```tsx
import { useGaslessTransaction } from "@/hooks/useGaslessTransaction";
import { SystemProgram, PublicKey } from "@solana/web3.js";

function MintButton() {
  const { sendGasless } = useGaslessTransaction();

  const handleMint = () => {
    sendGasless({
      instructions: [
        // Your program instructions here — user doesn't pay any SOL
        SystemProgram.transfer({
          fromPubkey: new PublicKey("..."),
          toPubkey: new PublicKey("..."),
          lamports: 0,
        }),
      ],
      onSuccess: (sig) => console.log("Minted!", sig),
    });
  };

  return <button onClick={handleMint}>Mint (Free!)</button>;
}
```

---

## Step 3 — Octane Relay Setup

If the user chose **Octane**, guide them through:

1. **Deploy Octane** — self-hosted or use a public relay.
2. **Configure token payment** — users pay fees in USDC/BONK instead of SOL.
3. **Client integration** — similar to above but POST to Octane endpoint.

Reference: [Octane GitHub](https://github.com/solana-labs/octane)

Provide a trimmed integration snippet:

```typescript
// Using Octane as a relay
const octaneEndpoint = "https://your-octane-instance.com/api/v1/transfer";

const response = await fetch(octaneEndpoint, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    transaction: Buffer.from(transaction.serialize()).toString("base64"),
    // Octane deducts fee from user's token account instead of SOL
    tokenMint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  }),
});
```

---

## Step 4 — Session Keys (Advanced)

If the user chose **session keys**, guide them through:

1. **Generate ephemeral keypair** in the browser.
2. **User approves a delegate** — an on-chain instruction that grants the
   session key permission to sign on behalf of the user for N minutes.
3. **Auto-sign** transactions with the session key (no wallet popups).
4. **Expire / revoke** the session key after timeout or user logout.

> ⚠️ **Security warning:** Session keys must be scoped to specific programs
> and expire. Never grant blanket signing authority.

```typescript
// Simplified session key flow
import { Keypair } from "@solana/web3.js";

// 1. Generate ephemeral key (lives only in browser memory)
const sessionKey = Keypair.generate();

// 2. User signs a "create session" instruction delegating
//    authority to sessionKey.publicKey for 30 minutes
const createSessionIx = yourProgram.methods
  .createSession({
    delegate: sessionKey.publicKey,
    expiresAt: Math.floor(Date.now() / 1000) + 1800,
    allowedPrograms: [YOUR_PROGRAM_ID],
  })
  .accounts({ authority: userWallet })
  .instruction();

// 3. Subsequent transactions are signed by sessionKey — no wallet popup
const tx = new VersionedTransaction(message);
tx.sign([sessionKey]); // Instant, no user interaction
await connection.sendRawTransaction(tx.serialize());
```

---

## Step 5 — Security Checklist

Before deploying any gasless flow, verify:

- [ ] Fee payer private key is stored in environment variables, never in code.
- [ ] Rate limiting is enforced per-wallet (prevent draining).
- [ ] Server validates that instructions target only expected program IDs.
- [ ] Fee payer balance is monitored with alerts (< 1 SOL triggers warning).
- [ ] Transaction simulation runs before fee payer signs.
- [ ] CORS is restricted to your frontend domain.
- [ ] HTTPS is enforced on the relay/API endpoint.

---

## Step 6 — Offer Follow-Up

After implementing gasless flows, offer:

1. **"Want me to audit the overall UX?"** → Load [ux-audit.md](./ux-audit.md).
2. **"Want me to scaffold remaining UI components?"** → Load
   [scaffold-ui.md](./scaffold-ui.md).
