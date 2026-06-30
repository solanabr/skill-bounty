# Wallet Connection Lifecycle

Full wallet connection lifecycle patterns for Solana dApps: provider detection, multi-wallet UI, auto-reconnect, session persistence, wallet switching, and "not installed" UX.

---

## Provider Detection

Phantom injects `window.phantom.solana` on `https://`, `localhost`, or `127.0.0.1` sites. It does NOT inject on `http://` or in cross-origin iframes.

```typescript
function getPhantomProvider(): PhantomProvider | null {
  if ('phantom' in window) {
    const provider = window.phantom?.solana;
    if (provider?.isPhantom) return provider;
  }
  return null;
}
```

### Multi-Wallet Detection via Wallet Standard

Use the Wallet Standard for chain-agnostic wallet discovery. The `@wallet-standard/core` package provides `getWallets()`, which returns currently-registered wallets synchronously and supports registration subscriptions. This is the recommended approach for 2026 — it works with Phantom, Solflare, Backpack, and any Wallet Standard-compliant wallet.

```bash
npm install @wallet-standard/core
```

```typescript
import { getWallets } from '@wallet-standard/core';

type DetectedWallet = {
  name: string;
  icon: string;
  url: string;
  features: Set<string>; // 'signMessage', 'signTransaction', 'signAndSendTransaction'
};

function detectWallets(): DetectedWallet[] {
  const walletStandard = getWallets();
  return walletStandard.get().map(wallet => ({
    name: wallet.name,
    icon: wallet.icon,
    url: wallet.url,
    features: new Set(Object.keys(wallet.features)),
  }));
}

// For reactive updates when wallets register after initial load:
function subscribeToWalletRegistrations(callback: (wallets: DetectedWallet[]) => void): () => void {
  const walletStandard = getWallets();
  const off = walletStandard.on('register', () => {
    callback(detectWallets());
  });
  return off;
}
```

### Direct Provider Fallback

For wallets that don't implement Wallet Standard, check for known injection points:

```typescript
const PROVIDER_MAP = {
  phantom: () => window.phantom?.solana,
  solflare: () => window.solflare,
  backpack: () => window.backpack,
};
```

---

## Connection Flow

### Standard Connection

```typescript
async function connectWallet(
  provider: PhantomProvider
): Promise<{ publicKey: string } | { error: WalletError }> {
  try {
    const { publicKey } = await provider.connect();
    return { publicKey: publicKey.toString() };
  } catch (err: any) {
    if (err.code === 4001) {
      return { error: { code: 'USER_REJECTED', message: 'Connection request was rejected' } };
    }
    if (err.code === 4100) {
      return { error: { code: 'UNAUTHORIZED', message: 'Wallet not authorized for this site' } };
    }
    return { error: { code: 'UNKNOWN', message: err.message ?? 'Connection failed' } };
  }
}
```

### Auto-Reconnect (Eager Connect)

After a user has connected once, Phantom whitelists the domain. Use `onlyIfTrusted: true` to silently reconnect on subsequent visits without showing a popup.

```typescript
async function autoReconnect(
  provider: PhantomProvider
): Promise<string | null> {
  try {
    const { publicKey } = await provider.connect({ onlyIfTrusted: true });
    return publicKey.toString();
  } catch {
    // Not trusted yet or wallet locked — no popup shown either way
    return null;
  }
}
```

**When to call**: On app mount, before rendering the wallet UI. If it returns `null`, show the "Connect Wallet" button.

### React Hook Pattern

```typescript
function useWalletConnection(options?: {
  onAccountSwitch?: (newAddress: string) => void;
}) {
  const [address, setAddress] = useState<string | null>(null);
  const [status, setStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected');
  const providerRef = useRef<PhantomProvider | null>(null);
  const onAccountSwitchRef = useRef(options?.onAccountSwitch);
  onAccountSwitchRef.current = options?.onAccountSwitch;

  // Auto-reconnect on mount
  useEffect(() => {
    const provider = getPhantomProvider();
    if (!provider) return;
    providerRef.current = provider;

    autoReconnect(provider).then((addr) => {
      if (addr) {
        setAddress(addr);
        setStatus('connected');
      }
    });

    // Listen for account changes
    provider.on('accountChanged', (publicKey: PublicKey | null) => {
      if (publicKey) {
        setAddress(publicKey.toString());
        // Reset all per-wallet data (balances, NFTs, positions) and refetch
        onAccountSwitchRef.current?.(publicKey.toString());
      } else {
        // User switched to an account that hasn't whitelisted this app
        provider.connect({ onlyIfTrusted: true }).then(({ publicKey }) => {
          setAddress(publicKey.toString());
          onAccountSwitchRef.current?.(publicKey.toString());
        }).catch(() => {
          setAddress(null);
          setStatus('disconnected');
        });
      }
    });

    // Listen for disconnect
    provider.on('disconnect', () => {
      setAddress(null);
      setStatus('disconnected');
    });

    return () => {
      provider.removeAllListeners();
    };
  }, []);

  const connect = useCallback(async () => {
    if (!providerRef.current) {
      window.open('https://phantom.app/', '_blank');
      return;
    }
    setStatus('connecting');
    const result = await connectWallet(providerRef.current);
    if ('publicKey' in result) {
      setAddress(result.publicKey);
      setStatus('connected');
    } else {
      setStatus('disconnected');
    }
  }, []);

  const disconnect = useCallback(async () => {
    await providerRef.current?.disconnect();
    setAddress(null);
    setStatus('disconnected');
  }, []);

  return { address, status, connect, disconnect };
}
```

**Usage** — pass `onAccountSwitch` to clear cached data and refetch for the new account:

```typescript
const { address, status, connect, disconnect } = useWalletConnection({
  onAccountSwitch: (newAddress) => {
    queryClient.clear(); // Clear TanStack Query cache
    refetchAccountData(newAddress);
  },
});
```

---

## Wallet Switching Mid-Session

When a user switches accounts in their wallet, the `accountChanged` event fires. Your dApp must handle this gracefully:

```typescript
provider.on('accountChanged', (publicKey: PublicKey | null) => {
  if (publicKey) {
    // New account had already whitelisted the app — update state
    setAddress(publicKey.toString());
    // Reset all per-wallet data (balances, positions, etc.)
    resetWalletData();
    // Re-fetch data for the new account
    refetchAccountData(publicKey);
  } else {
    // New account hasn't whitelisted — attempt silent reconnect
    provider.connect({ onlyIfTrusted: true })
      .then(({ publicKey }) => {
        setAddress(publicKey.toString());
        resetWalletData();
        refetchAccountData(publicKey);
      })
      .catch(() => {
        // User declined or wallet locked — disconnect
        setAddress(null);
        setStatus('disconnected');
      });
  }
});
```

### Critical: Reset State on Switch

```typescript
// BAD: Stale data from previous account persists
provider.on('accountChanged', (publicKey) => {
  setAddress(publicKey.toString());
  // Balances, NFTs, and positions are now wrong!
});

// GOOD: Reset everything, then refetch
provider.on('accountChanged', (publicKey) => {
  queryClient.clear(); // Clear TanStack Query cache
  setAddress(publicKey.toString());
  refetchAccountData(publicKey);
});
```

---

## "Wallet Not Installed" UX

### Desktop

```tsx
function ConnectButton() {
  const provider = getPhantomProvider();

  if (!provider) {
    return (
      <a
        href="https://phantom.app/"
        target="_blank"
        rel="noopener noreferrer"
        className="connect-button"
      >
        Get Phantom Wallet
      </a>
    );
  }

  return <button onClick={connect}>Connect Wallet</button>;
}
```

### Mobile (No Browser Extensions)

On mobile, there are no browser extensions. Use Phantom deep links to redirect to the Phantom app. See [mobile-ux.md](mobile-ux.md) for the full deep-link pattern.

```tsx
function MobileConnectButton() {
  const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent);

  if (isMobile) {
    const redirectUrl = encodeURIComponent(window.location.href);
    const connectUrl = `https://phantom.app/ul/v1/connect?app_url=${window.location.origin}&redirect_link=${redirectUrl}&cluster=mainnet-beta`;
    return (
      <a href={connectUrl} className="connect-button">
        Open in Phantom
      </a>
    );
  }

  return <DesktopConnectButton />;
}
```

---

## Feature Detection

Not all wallets support the same methods. Detect capabilities before calling them:

```typescript
type WalletFeatures = {
  signMessage: boolean;
  signAndSendTransaction: boolean;
  signTransaction: boolean;
  signAllTransactions: boolean;
};

function detectFeatures(provider: any): WalletFeatures {
  return {
    signMessage: typeof provider.signMessage === 'function',
    signAndSendTransaction: typeof provider.signAndSendTransaction === 'function',
    signTransaction: typeof provider.signTransaction === 'function',
    signAllTransactions: typeof provider.signAllTransactions === 'function',
  };
}
```

### Feature Degradation Pattern

```typescript
async function sendTransaction(
  provider: any,
  transaction: Transaction
): Promise<string> {
  const features = detectFeatures(provider);

  // Preferred: sign and send in one call (wallet handles broadcast)
  if (features.signAndSendTransaction) {
    const { signature } = await provider.signAndSendTransaction(transaction);
    return signature;
  }

  // Fallback: sign only, then broadcast yourself
  if (features.signTransaction) {
    const signed = await provider.signTransaction(transaction);
    return await connection.sendRawTransaction(signed.serialize());
  }

  throw new Error('Wallet does not support transaction signing');
}
```

> **Warning**: `signTransaction` and `signAllTransactions` are NOT in the Wallet Standard and may be deprecated. Always prefer `signAndSendTransaction`. The fallback above exists for legacy wallets only.

---

## Wallet-Specific Behavior Table

| Behavior | Phantom | Solflare | Backpack |
|----------|---------|----------|----------|
| Injection point | `window.phantom.solana` | `window.solflare` | `window.backpack` |
| Auto-reconnect | `connect({ onlyIfTrusted: true })` | `connect({ onlyIfTrusted: true })` | Wallet Standard `autoConnect` |
| Priority fee auto-handling | Yes (auto-applies if not set) | Varies | Varies |
| Transaction simulation | Automatic, not customizable | Automatic | Automatic |
| `signTransaction` (sign only) | Supported via `window.solana` (not Wallet Standard) | Supported | Supported |
| `signAndSendTransaction` | Supported (recommended) | Supported | Supported |
| `signMessage` | Supported (`display: "utf8" \| "hex"`) | Supported | Supported |
| Mobile deep links | `phantom.app/ul/v1/...` | Solflare deep links | Backpack deep links |
| Domain branding in dialog | Open Graph `og:title` + `apple-touch-icon` | Varies | Varies |
| Embedded wallets | Yes (Phantom Connect SDK, social login) | No | No |
| Spending limit (embedded) | $1,000 USD/day per app | N/A | N/A |
| Session duration (embedded) | 7 days | N/A | N/A |

---

## Connection Timeout Handling

Wallet connection popups can hang if the user ignores them. Implement a timeout:

```typescript
async function connectWithTimeout(
  provider: PhantomProvider,
  timeoutMs = 30_000
): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const { publicKey } = await Promise.race([
      provider.connect(),
      new Promise<never>((_, reject) => {
        controller.signal.addEventListener('abort', () => {
          reject(new Error('Connection timed out — please try again'));
        });
      }),
    ]);
    return publicKey.toString();
  } finally {
    clearTimeout(timeout);
  }
}
```

> **Note**: The `AbortController` here cancels the *race*, but `provider.connect()` itself is not cancelable — the Phantom popup may remain open and resolve later. If it resolves after the timeout, the rejected promise is unhandled. Consider attaching a `.catch(() => {})` to `provider.connect()` to swallow the late resolution, or tracking whether the timeout already fired to ignore stale results.

---

## Accessibility for Wallet UI

- **Focus trap**: When showing a wallet selection modal, trap focus inside it. Return focus to the trigger button on close.
- **Keyboard navigation**: Wallet options should be navigable with arrow keys (roving tabindex). Enter/Space to select.
- **Screen reader announcements**: Use `aria-live="polite"` for connection status changes:
  ```tsx
  <div aria-live="polite" className="sr-only">
    {status === 'connecting' && 'Connecting to wallet...'}
    {status === 'connected' && `Connected to ${shortAddress(address)}`}
    {status === 'disconnected' && 'Wallet disconnected'}
  </div>
  ```
- **Color independence**: Don't rely on color alone for connection state (green dot). Include text or icon labels.

---

## Best Practices

- [ ] Auto-reconnect on mount with `onlyIfTrusted: true` — no popup for returning users
- [ ] Handle `accountChanged` event — reset all per-wallet state on switch
- [ ] Handle `disconnect` event — clear state and redirect to disconnected view
- [ ] Detect wallet features before calling methods — graceful degradation
- [ ] Show "Get Phantom" link when wallet not installed (desktop) or deep link (mobile)
- [ ] Implement connection timeout — hung popups degrade UX silently
- [ ] Use `aria-live` for connection status announcements
- [ ] Never store private keys or sensitive wallet data in frontend code
- [ ] Clear all cached data (TanStack Query, local state) on wallet switch
- [ ] Test with wallet locked, wallet closed, and wallet uninstalled scenarios
