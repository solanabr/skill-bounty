# Scaffold UI — Solana Wallet & Transaction Components

You are scaffolding **production-ready** frontend components for a Solana dApp.
All templates target the 2026 Solana stack: `@solana/web3.js` v2,
`@solana/wallet-adapter-react` v0.15+, and React 19 / Vue 3.5+.

---

## Step 1 — Determine Scope

Ask the user which components they need. Default to **all** if unspecified:

| Component                | Description                                      |
|--------------------------|--------------------------------------------------|
| `WalletConnectionGuard`  | Wraps pages that require a connected wallet.     |
| `TransactionToast`       | Real-time tx status (pending → confirmed → done).|
| `SendTransactionButton`  | One-click send with simulation, retry, and fees. |
| `ErrorBoundary`          | Catches and decodes Solana/Anchor errors.        |
| `PriorityFeeSelector`    | UI for users to pick tx speed (low/med/high).    |

Also ask:
- **Framework:** React (default) or Vue 3.
- **Styling:** Tailwind, CSS Modules, or Vanilla CSS. Default: CSS Modules.
- **State management:** React Context (default), Zustand, or Jotai.

---

## Step 2 — Generate Components

### 2.1 WalletConnectionGuard (React)

```tsx
// components/WalletConnectionGuard.tsx
"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import type { ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

export function WalletConnectionGuard({ children, fallback }: Props) {
  const { connected, connecting } = useWallet();

  if (connecting) {
    return (
      <div className="wallet-guard wallet-guard--connecting" role="status">
        <span className="spinner" aria-label="Connecting wallet…" />
        <p>Connecting wallet…</p>
      </div>
    );
  }

  if (!connected) {
    return (
      fallback ?? (
        <div className="wallet-guard wallet-guard--disconnected">
          <h2>Connect Your Wallet</h2>
          <p>You need a Solana wallet to use this app.</p>
          <WalletMultiButton />
        </div>
      )
    );
  }

  return <>{children}</>;
}
```

### 2.2 TransactionToast (React)

```tsx
// components/TransactionToast.tsx
"use client";

import { useCallback, useState, useRef, useEffect } from "react";
import type { TransactionSignature } from "@solana/web3.js";

type TxStatus = "idle" | "signing" | "sending" | "confirming" | "confirmed" | "error";

interface TxState {
  status: TxStatus;
  signature?: TransactionSignature;
  error?: string;
  explorerUrl?: string;
}

const EXPLORER_BASE = "https://explorer.solana.com/tx/";

export function useTransactionToast(cluster: "mainnet-beta" | "devnet" = "mainnet-beta") {
  const [state, setState] = useState<TxState>({ status: "idle" });
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>();

  const update = useCallback((patch: Partial<TxState>) => {
    setState((prev) => ({ ...prev, ...patch }));
  }, []);

  const start = useCallback(() => update({ status: "signing", error: undefined }), [update]);
  const sending = useCallback(() => update({ status: "sending" }), [update]);

  const confirming = useCallback(
    (signature: TransactionSignature) =>
      update({
        status: "confirming",
        signature,
        explorerUrl: `${EXPLORER_BASE}${signature}?cluster=${cluster}`,
      }),
    [update, cluster],
  );

  const confirmed = useCallback(() => {
    update({ status: "confirmed" });
    timeoutRef.current = setTimeout(() => update({ status: "idle" }), 5000);
  }, [update]);

  const fail = useCallback(
    (error: unknown) =>
      update({
        status: "error",
        error: error instanceof Error ? error.message : String(error),
      }),
    [update],
  );

  const reset = useCallback(() => setState({ status: "idle" }), []);

  useEffect(() => () => clearTimeout(timeoutRef.current), []);

  return { state, start, sending, confirming, confirmed, fail, reset };
}

export function TransactionToast({ state }: { state: TxState }) {
  if (state.status === "idle") return null;

  const statusMap: Record<TxStatus, { label: string; icon: string }> = {
    idle: { label: "", icon: "" },
    signing: { label: "Waiting for wallet approval…", icon: "✍️" },
    sending: { label: "Sending transaction…", icon: "📡" },
    confirming: { label: "Confirming on-chain…", icon: "⏳" },
    confirmed: { label: "Transaction confirmed!", icon: "✅" },
    error: { label: state.error ?? "Transaction failed", icon: "❌" },
  };

  const { label, icon } = statusMap[state.status];

  return (
    <div
      className={`tx-toast tx-toast--${state.status}`}
      role="alert"
      aria-live="polite"
    >
      <span className="tx-toast__icon">{icon}</span>
      <span className="tx-toast__label">{label}</span>
      {state.explorerUrl && (
        <a
          href={state.explorerUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="tx-toast__link"
        >
          View on Explorer ↗
        </a>
      )}
    </div>
  );
}
```

### 2.3 SendTransactionButton (React)

```tsx
// components/SendTransactionButton.tsx
"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import {
  TransactionMessage,
  VersionedTransaction,
  ComputeBudgetProgram,
  type TransactionInstruction,
} from "@solana/web3.js";
import { useCallback, useState } from "react";
import { useTransactionToast } from "./TransactionToast";

interface Props {
  instructions: TransactionInstruction[];
  label?: string;
  computeUnits?: number;
  priorityFee?: number; // micro-lamports per CU
  onSuccess?: (signature: string) => void;
  onError?: (error: Error) => void;
  className?: string;
  disabled?: boolean;
}

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1500;

export function SendTransactionButton({
  instructions,
  label = "Send Transaction",
  computeUnits = 200_000,
  priorityFee = 1_000,
  onSuccess,
  onError,
  className,
  disabled,
}: Props) {
  const { connection } = useConnection();
  const { publicKey, sendTransaction } = useWallet();
  const toast = useTransactionToast();
  const [busy, setBusy] = useState(false);

  const handleSend = useCallback(async () => {
    if (!publicKey) return;
    setBusy(true);
    toast.start();

    try {
      // Prepend compute budget instructions
      const budgetIxs = [
        ComputeBudgetProgram.setComputeUnitLimit({ units: computeUnits }),
        ComputeBudgetProgram.setComputeUnitPrice({ microLamports: priorityFee }),
      ];

      const allInstructions = [...budgetIxs, ...instructions];

      let lastError: Error | null = null;

      for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
        try {
          const { blockhash, lastValidBlockHeight } =
            await connection.getLatestBlockhash("confirmed");

          const messageV0 = new TransactionMessage({
            payerKey: publicKey,
            recentBlockhash: blockhash,
            instructions: allInstructions,
          }).compileToV0Message();

          const transaction = new VersionedTransaction(messageV0);

          toast.sending();

          const signature = await sendTransaction(transaction, connection, {
            skipPreflight: false,
            maxRetries: 2,
          });

          toast.confirming(signature);

          await connection.confirmTransaction(
            { signature, blockhash, lastValidBlockHeight },
            "confirmed",
          );

          toast.confirmed();
          onSuccess?.(signature);
          setBusy(false);
          return;
        } catch (err) {
          lastError = err instanceof Error ? err : new Error(String(err));

          const isRetryable =
            lastError.message.includes("BlockhashNotFound") ||
            lastError.message.includes("block height exceeded");

          if (!isRetryable || attempt === MAX_RETRIES - 1) break;

          await new Promise((r) => setTimeout(r, RETRY_DELAY_MS * (attempt + 1)));
        }
      }

      throw lastError ?? new Error("Transaction failed after retries");
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      toast.fail(error);
      onError?.(error);
    } finally {
      setBusy(false);
    }
  }, [
    publicKey,
    connection,
    sendTransaction,
    instructions,
    computeUnits,
    priorityFee,
    toast,
    onSuccess,
    onError,
  ]);

  return (
    <button
      onClick={handleSend}
      disabled={disabled || busy || !publicKey}
      className={`send-tx-btn ${busy ? "send-tx-btn--busy" : ""} ${className ?? ""}`}
      aria-busy={busy}
    >
      {busy ? "Processing…" : label}
    </button>
  );
}
```

### 2.4 ErrorBoundary (React)

```tsx
// components/SolanaErrorBoundary.tsx
"use client";

import { Component, type ReactNode, type ErrorInfo } from "react";

// Common Anchor / Solana error code mappings
const KNOWN_ERRORS: Record<number, string> = {
  0x0: "Unknown error",
  0x1: "Insufficient funds for transaction",
  0x3: "Account already in use",
  0x5: "Invalid program argument",
  0x11: "Borsh deserialization failed — check instruction data",
  0x12: "Borsh serialization failed",
  0x64: "Account not initialized",
  0xbc: "Token account not found",
  0x1194: "Anchor: Constraint violated",
  0x1195: "Anchor: Account discriminator mismatch",
  0x1770: "Anchor: Declared program ID mismatch",
  0x1771: "Anchor: IDL instruction not found",
  6000: "Custom program error — check program logs",
};

interface Props {
  children: ReactNode;
  fallback?: (props: { error: Error; reset: () => void }) => ReactNode;
}

interface State {
  error: Error | null;
}

export class SolanaErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[SolanaErrorBoundary]", error, info.componentStack);
  }

  reset = () => this.setState({ error: null });

  decodeError(error: Error): string {
    const msg = error.message;

    // Try to extract Anchor error code: "custom program error: 0x1194"
    const hexMatch = msg.match(/custom program error:\s*0x([0-9a-fA-F]+)/i);
    if (hexMatch) {
      const code = parseInt(hexMatch[1], 16);
      return KNOWN_ERRORS[code] ?? `Program error 0x${hexMatch[1]}`;
    }

    // Try decimal: "Error Code: 6001"
    const decMatch = msg.match(/Error Code:\s*(\d+)/);
    if (decMatch) {
      const code = parseInt(decMatch[1], 10);
      return KNOWN_ERRORS[code] ?? `Program error #${code}`;
    }

    // Wallet rejection
    if (msg.includes("User rejected")) return "You cancelled the transaction.";

    // Timeout
    if (msg.includes("Transaction was not confirmed in"))
      return "Transaction timed out. The network may be congested — try again.";

    return msg;
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    if (this.props.fallback) {
      return this.props.fallback({ error, reset: this.reset });
    }

    return (
      <div className="sol-error-boundary" role="alert">
        <h3>⚠️ Something went wrong</h3>
        <p className="sol-error-boundary__msg">{this.decodeError(error)}</p>
        <details>
          <summary>Technical details</summary>
          <pre>{error.message}</pre>
        </details>
        <button onClick={this.reset} className="sol-error-boundary__retry">
          Try Again
        </button>
      </div>
    );
  }
}
```

### 2.5 PriorityFeeSelector (React)

```tsx
// components/PriorityFeeSelector.tsx
"use client";

import { useConnection } from "@solana/wallet-adapter-react";
import { useState, useEffect, useCallback } from "react";
import type { PublicKey } from "@solana/web3.js";

interface Props {
  programIds?: PublicKey[];
  onChange: (microLamports: number) => void;
  defaultTier?: "low" | "medium" | "high";
}

interface FeeTiers {
  low: number;
  medium: number;
  high: number;
}

export function PriorityFeeSelector({
  programIds,
  onChange,
  defaultTier = "medium",
}: Props) {
  const { connection } = useConnection();
  const [tiers, setTiers] = useState<FeeTiers>({ low: 100, medium: 1_000, high: 50_000 });
  const [selected, setSelected] = useState<keyof FeeTiers>(defaultTier);
  const [loading, setLoading] = useState(true);

  const fetchFees = useCallback(async () => {
    setLoading(true);
    try {
      const fees = await connection.getRecentPrioritizationFees({
        lockedWritableAccounts: programIds ?? [],
      });

      if (fees.length === 0) {
        setLoading(false);
        return;
      }

      const sorted = fees
        .map((f) => f.prioritizationFee)
        .filter((f) => f > 0)
        .sort((a, b) => a - b);

      if (sorted.length > 0) {
        const p25 = sorted[Math.floor(sorted.length * 0.25)] ?? 100;
        const p50 = sorted[Math.floor(sorted.length * 0.5)] ?? 1_000;
        const p75 = sorted[Math.floor(sorted.length * 0.75)] ?? 50_000;
        setTiers({ low: p25, medium: p50, high: p75 });
      }
    } catch (err) {
      console.warn("Failed to fetch priority fees, using defaults", err);
    } finally {
      setLoading(false);
    }
  }, [connection, programIds]);

  useEffect(() => {
    fetchFees();
  }, [fetchFees]);

  useEffect(() => {
    onChange(tiers[selected]);
  }, [selected, tiers, onChange]);

  const tierConfig = [
    { key: "low" as const, label: "🐢 Slow", desc: "Lower cost, slower landing" },
    { key: "medium" as const, label: "⚡ Standard", desc: "Balanced speed & cost" },
    { key: "high" as const, label: "🚀 Fast", desc: "Higher cost, faster landing" },
  ];

  return (
    <fieldset className="fee-selector" disabled={loading}>
      <legend className="fee-selector__legend">Transaction Speed</legend>
      <div className="fee-selector__options">
        {tierConfig.map(({ key, label, desc }) => (
          <label
            key={key}
            className={`fee-selector__option ${
              selected === key ? "fee-selector__option--active" : ""
            }`}
          >
            <input
              type="radio"
              name="priorityFee"
              value={key}
              checked={selected === key}
              onChange={() => setSelected(key)}
              className="sr-only"
            />
            <span className="fee-selector__label">{label}</span>
            <span className="fee-selector__desc">{desc}</span>
            <span className="fee-selector__price">
              {loading ? "…" : `${tiers[key].toLocaleString()} µL/CU`}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
```

---

## Step 3 — Vue 3 Variants

If the user selected **Vue 3**, adapt each component above to Vue 3 Composition API
(`<script setup lang="ts">`). Key differences:

- Replace `useWallet()` with `useWallet()` from `solana-wallets-vue`.
- Replace `useConnection()` with `useConnection()` from `solana-wallets-vue`.
- Use `ref()` / `computed()` instead of `useState` / `useMemo`.
- Use `<Teleport to="body">` for toast overlay.
- Use `onErrorCaptured` lifecycle hook instead of Error Boundary class.

Generate equivalent `.vue` SFCs following the same logic and structure as the
React versions above.

---

## Step 4 — Wiring Instructions

After generating the components, provide the user with:

1. **Dependency installation command:**

```bash
npm install @solana/web3.js@^2 @solana/wallet-adapter-react @solana/wallet-adapter-react-ui @solana/wallet-adapter-wallets
```

2. **App-level provider setup** (`_app.tsx` or `layout.tsx`):

```tsx
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import {
  PhantomWalletAdapter,
  SolflareWalletAdapter,
  BackpackWalletAdapter,
} from "@solana/wallet-adapter-wallets";
import "@solana/wallet-adapter-react-ui/styles.css";

const wallets = [
  new PhantomWalletAdapter(),
  new SolflareWalletAdapter(),
  new BackpackWalletAdapter(),
];

export default function App({ children }: { children: React.ReactNode }) {
  return (
    <ConnectionProvider endpoint={process.env.NEXT_PUBLIC_RPC_URL!}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>
          <SolanaErrorBoundary>
            {children}
          </SolanaErrorBoundary>
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
```

3. **File placement guidance** — tell the user where to place each file in
   their existing project structure.

---

## Step 5 — Offer Follow-Up

After scaffolding, offer:

1. **"Want me to audit your existing UX?"** → Load [ux-audit.md](./ux-audit.md).
2. **"Want to add gasless transactions?"** → Load [gasless-flow.md](./gasless-flow.md).
