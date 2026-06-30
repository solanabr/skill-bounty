# Mobile Wallet UX

Mobile wallet interaction patterns for Solana dApps: Phantom deep links, session management, redirect callbacks, Android intent handling, "wallet not installed" on mobile, and iOS limitations.

> **Delegation**: For full Mobile Wallet Adapter (MWA) protocol integration in React Native / Expo apps, delegate to the `solana-mobile` skill. This file covers web-to-mobile deep linking and mobile browser UX only.

---

## Desktop vs Mobile: Fundamental Differences

| Aspect | Desktop (Web) | Mobile (Web) |
|--------|---------------|-------------|
| Wallet connection | Browser extension injection (`window.phantom.solana`) | Deep links to Phantom app (no extensions on mobile) |
| Transaction signing | Extension popup | App switch to Phantom → app switch back |
| Session model | `onlyIfTrusted: true` for auto-reconnect | Session token (base58, non-expiring) |
| Platform support | All desktop browsers | Android: Chrome; iOS: Safari (limited) |
| Provider detection | `window.phantom?.solana?.isPhantom` | Not available — must use deep links |

---

## Platform Detection

```typescript
function isMobileDevice(): boolean {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

function isAndroid(): boolean {
  return /Android/i.test(navigator.userAgent);
}

function isIOS(): boolean {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent);
}

function hasInjectedProvider(): boolean {
  return typeof window !== 'undefined' && !!window.phantom?.solana?.isPhantom;
}
```

### Routing Logic

```typescript
function getWalletStrategy(): 'extension' | 'deeplink' {
  if (hasInjectedProvider()) return 'extension';        // Desktop or Android with in-app browser
  if (isAndroid()) return 'deeplink';                   // Android — Phantom app available
  if (isIOS()) return 'deeplink';                       // iOS — universal links work, but with limitations
  if (isMobileDevice()) return 'deeplink';              // Other mobile — try deep links
  return 'extension';                                   // Desktop fallback
}
```

---

## Phantom Deep Links

Phantom supports universal links for mobile integration. The base URL is `https://phantom.app/ul/`.

### Connect via Deep Link

```
https://phantom.app/ul/v1/connect
  ?app_url=https://yourdapp.com
  &dapp_encryption_public_key=<base58-x25519-public-key>
  &redirect_link=<url-encoded-callback>
  &cluster=mainnet-beta
```

| Parameter | Required | Description |
|-----------|----------|-------------|
| `app_url` | Yes | Your dApp URL (stored in session for validation) |
| `dapp_encryption_public_key` | Yes | x25519 public key for encrypting the session |
| `redirect_link` | Yes | URL to redirect back to after approval/rejection |
| `cluster` | No | `mainnet-beta` (default), `testnet`, `devnet` |

### Redirect Link Types

| Type | Example | Returns to app? | Shows branding? |
|------|---------|----------------|-----------------|
| HTTPS URL | `https://yourapp.com/callback` | No (opens mobile browser) | Yes (logo, title shown) |
| Custom scheme URI | `mydapp://onPhantomConnected` | Yes (returns to app) | No (no branding) |

**Guidance**: Use HTTPS URLs if branding matters (user lands in browser). Use custom scheme URIs if seamless app redirection is critical (no branding in Phantom dialog).

### Redirect Response

After the user approves in Phantom, they're redirected back with query parameters:

```
// Approval:
mydapp://onPhantomConnected?phantom_encryption_public_key=<base58>&nonce=<base58>&data=<encrypted-json>

// Rejection:
mydapp://onPhantomConnected?errorCode=4001&errorMessage=User+rejected+the+request
```

The `data` field is encrypted JSON containing `public_key` and `session`.

---

## Session Management (Deep Links)

### Session Properties

- Sessions **do not expire** — persist indefinitely until the user revokes
- Session is base58-encoded: 64-byte signature + JSON data
- JSON data: `{ app_url, timestamp, chain, cluster }`
- Must pass `session` on all subsequent deep link requests

### Session Validation

```typescript
import nacl from 'tweetnacl';
import bs58 from 'bs58';

function validateSession(session: string, phantomPublicKey: string): boolean {
  // The session string is a base58-encoded signed message:
  //   [64-byte Ed25519 signature][JSON payload bytes]
  // nacl.sign.open(signedMessage, publicKey) takes 2 args — the full
  // signature+message blob and the signer's public key. It returns the
  // verified message bytes, or null if the signature is invalid.
  const sessionBytes = bs58.decode(session);
  const pubKey = bs58.decode(phantomPublicKey);

  const result = nacl.sign.open(sessionBytes, pubKey);
  return result !== null;
}
```

### Invalid Session Reasons

1. Not signed by current wallet keypair (user switched wallets)
2. Signed by current keypair but JSON data fails (user switched chains/networks, or `app_url` blocklisted)

When a session is invalid, reconnect via the `connect` deep link.

---

## Transaction Signing via Deep Link

### signAndSendTransaction (Deprecated for Deep Links)

> **Warning**: `signAndSendTransaction` deep link is **deprecated**. Use `signAllTransactions` or `signTransaction` and submit the transaction yourself via `sendRawTransaction`.

### signTransaction (Deep Link)

```
https://phantom.app/ul/v1/signTransaction
  ?dapp_encryption_public_key=<base58>
  &nonce=<base58>
  &redirect_link=<url-encoded-callback>
  &payload=<encrypted-json>
```

Encrypted payload: `{ transaction: <base58-serialized>, session: <base58> }`

Response: `{ transaction: <signed-base58> }` — Phantom does NOT submit. You broadcast via `sendRawTransaction`.

### signAllTransactions (Deep Link)

Same URL pattern with `/signAllTransactions`. Payload: `{ transactions: [<base58>, ...], session }`. Response: `{ transactions: [<signed-base58>, ...] }`.

---

## Full Mobile Connection Flow

```typescript
class PhantomMobileWallet {
  private session: string | null = null;
  private phantomPublicKey: string | null = null;
  private encryptionKeypair: nacl.BoxKeyPair;

  constructor() {
    this.encryptionKeypair = nacl.box.keyPair();
  }

  getConnectUrl(redirectUrl: string, cluster: string = 'mainnet-beta'): string {
    const params = new URLSearchParams({
      app_url: window.location.origin,
      dapp_encryption_public_key: bs58.encode(this.encryptionKeypair.publicKey),
      redirect_link: redirectUrl,
      cluster,
    });
    return `https://phantom.app/ul/v1/connect?${params.toString()}`;
  }

  handleRedirect(searchParams: URLSearchParams): {
    success: boolean;
    publicKey?: string;
    session?: string;
    error?: string;
  } {
    if (searchParams.has('errorCode')) {
      return {
        success: false,
        error: searchParams.get('errorMessage') ?? 'Connection rejected',
      };
    }

    // Guard required redirect parameters — missing values indicate a malformed response
    const phantomPublicKeyParam = searchParams.get('phantom_encryption_public_key');
    const nonceParam = searchParams.get('nonce');
    const dataParam = searchParams.get('data');

    if (!phantomPublicKeyParam || !nonceParam || !dataParam) {
      return {
        success: false,
        error: 'Malformed redirect response — missing required parameters',
      };
    }

    this.phantomPublicKey = phantomPublicKeyParam;
    const nonce = bs58.decode(nonceParam);
    const encryptedData = bs58.decode(dataParam);

    // Decrypt the data using Diffie-Hellman shared secret
    const sharedSecret = nacl.box.before(
      bs58.decode(this.phantomPublicKey),
      this.encryptionKeypair.secretKey
    );
    const decrypted = nacl.box.open.after(encryptedData, nonce, sharedSecret);
    if (!decrypted) {
      return {
        success: false,
        error: 'Decryption failed — response may have been tampered with',
      };
    }

    let json: { public_key: string; session: string };
    try {
      json = JSON.parse(new TextDecoder().decode(decrypted));
    } catch {
      return {
        success: false,
        error: 'Malformed redirect response — invalid JSON payload',
      };
    }

    this.session = json.session;
    return {
      success: true,
      publicKey: json.public_key,
      session: json.session,
    };
  }

  isConnected(): boolean {
    return this.session !== null && this.phantomPublicKey !== null;
  }
}
```

---

## App Context Switch UX

On mobile, signing a transaction causes an app switch: your dApp → Phantom app → your dApp. This is jarring if not handled well.

### Before the Switch

```tsx
function SendTransactionMobile({ onSign }: { onSign: () => void }) {
  const [switching, setSwitching] = useState(false);

  const handleSign = () => {
    setSwitching(true);
    onSign();
    // The browser will switch to Phantom app
    // When the user returns, the redirect handler fires
  };

  return (
    <div>
      {switching ? (
        <div className="switching-prompt">
          <Spinner />
          <p>Opening Phantom to approve transaction...</p>
          <p className="secondary">Switch back to this app after approving.</p>
        </div>
      ) : (
        <button onClick={handleSign}>Approve in Phantom</button>
      )}
    </div>
  );
}
```

### After the Switch (Handling the Redirect)

```typescript
useEffect(() => {
  // Check if we were redirected back from Phantom
  const params = new URLSearchParams(window.location.search);
  if (params.has('phantom_encryption_public_key') || params.has('errorCode')) {
    const result = wallet.handleRedirect(params);
    if (result.success) {
      setAddress(result.publicKey!);
      setStatus('connected');
    } else {
      setError(result.error!);
      setStatus('disconnected');
    }
    // Clean the URL
    window.history.replaceState({}, '', window.location.pathname);
  }
}, []);
```

---

## "Wallet Not Installed" on Mobile

### Android

If Phantom is not installed, the deep link will either:
- Open the Google Play Store (if the universal link is configured for it)
- Do nothing (if no app handles the URL)

```tsx
function MobileConnectButton() {
  const handleConnect = () => {
    const connectUrl = wallet.getConnectUrl(
      `${window.location.origin}/callback`
    );

    // Try to open the deep link
    window.location.href = connectUrl;

    // Fallback: if the app didn't open after 2 seconds, redirect to Play Store
    setTimeout(() => {
      if (document.visibilityState !== 'hidden') {
        window.location.href = 'https://play.google.com/store/apps/details?id=app.phantom';
      }
    }, 2_000);
  };

  return (
    <button onClick={handleConnect}>
      <PhantomIcon />
      Connect with Phantom
    </button>
  );
}
```

### iOS Limitations

iOS **does not support the Mobile Wallet Adapter (MWA) protocol**. Phantom's universal links (`phantom.app/ul/`) work for basic connection and signing, but with limitations:

- No local WebSocket communication between dApp and wallet
- Session management is more limited than Android
- No background signing — app must be in foreground
- Deep links return via Safari rather than a native app context

```tsx
function IOSConnectButton() {
  return (
    <div>
      <p>For the best experience on iOS, use the Phantom in-app browser:</p>
      <ol>
        <li>Open the Phantom app</li>
        <li>Tap the browser icon</li>
        <li>Navigate to this site</li>
      </ol>
      <a href="https://apps.apple.com/app/phantom-solana-wallet/id1598432977">
        Get Phantom for iOS
      </a>
    </div>
  );
}
```

---

## Android Platform Limitation

| Limit | Value | Impact |
|-------|-------|--------|
| Data passing between services/apps | 500 KB (~31k characters) | Large transactions may fail with `TransactionTooLarge` exception |
| iOS data passing limit | 1 MB | Less restrictive but still relevant for large ALT transactions |

If your transaction is large (many instructions, large ALT), split it or compress it before passing via deep link.

---

## Encryption (Deep Link)

Deep link communication uses Diffie-Hellman key exchange (x25519) for encryption:

1. dApp generates an x25519 keypair and sends its public key in `dapp_encryption_public_key`
2. Phantom generates its own keypair and returns `phantom_encryption_public_key`
3. Both derive a shared secret via DH
4. Subsequent requests: dApp sends encrypted `payload` → Phantom encrypts response as `data`

### Required Libraries

```bash
npm install tweetnacl bs58
```

```typescript
import nacl from 'tweetnacl';
import bs58 from 'bs58';

// Generate dApp encryption keypair
const dappKeypair = nacl.box.keyPair();
const dappPublicKey = bs58.encode(dappKeypair.publicKey);

// After receiving Phantom's public key, derive shared secret
const sharedSecret = nacl.box.before(
  bs58.decode(phantomPublicKey),
  dappKeypair.secretKey
);

// Encrypt a payload
function encryptPayload(payload: object, sharedSecret: Uint8Array): {
  nonce: string;
  data: string;
} {
  const nonce = nacl.randomBytes(24);
  const encrypted = nacl.box.after(
    new TextEncoder().encode(JSON.stringify(payload)),
    nonce,
    sharedSecret
  );
  return {
    nonce: bs58.encode(nonce),
    data: bs58.encode(encrypted),
  };
}
```

---

## Best Practices

- [ ] Detect platform (Android/iOS/desktop) and route to the appropriate wallet strategy
- [ ] Use universal links (`phantom.app/ul/`) not custom scheme (`phantom://`) for better compatibility
- [ ] Show "Opening Phantom..." message before the app switch — reduce user confusion
- [ ] Handle the redirect callback on page load — parse query params, clean the URL
- [ ] Persist the session token — it doesn't expire and enables silent reconnect
- [ ] Validate the session on reconnect — users may switch wallets between sessions
- [ ] Implement a 2-second fallback timer — if Phantom didn't open, redirect to app store
- [ ] For iOS, guide users to the Phantom in-app browser — deep link support is limited
- [ ] Keep transaction payloads under 500 KB for Android — avoid `TransactionTooLarge`
- [ ] Use HTTPS redirect links if branding matters; custom scheme if seamless return matters
- [ ] Use `tweetnacl` + `bs58` for encryption — standard for Phantom deep link protocol
- [ ] Delegate full MWA protocol (React Native) to the `solana-mobile` skill
