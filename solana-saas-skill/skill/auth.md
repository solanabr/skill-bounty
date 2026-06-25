# Auth — Privy (Email + Solana Wallet)

## Installation

```bash
npm install @privy-io/react-auth @privy-io/server-auth
```

## Setup

### 1. Get credentials

Dashboard: https://dashboard.privy.io
- Create app → copy **App ID** and **App Secret**
- Settings → Login Methods → enable **Email** + **Wallet**
- Settings → Embedded Wallets → enable, set chain to Solana

### 2. Provider

```tsx
// app/providers.tsx
'use client';
import { PrivyProvider } from '@privy-io/react-auth';
import { toSolanaWalletConnectors } from '@privy-io/react-auth/solana';

const solanaConnectors = toSolanaWalletConnectors({ shouldAutoConnect: false });

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <PrivyProvider
      appId={process.env.NEXT_PUBLIC_PRIVY_APP_ID!}
      config={{
        loginMethods: ['email', 'wallet'],
        appearance: {
          theme: 'dark',
          accentColor: '#7c3aed',
          logo: '/logo.png',
        },
        externalWallets: { solana: { connectors: solanaConnectors } },
        embeddedWallets: {
          createOnLogin: 'users-without-wallets',
          noPromptOnSignature: true,
        },
        defaultChain: { id: 101, name: 'Solana Mainnet' },
      }}
    >
      {children}
    </PrivyProvider>
  );
}
```

### 3. Wrap layout

```tsx
// app/layout.tsx
import { Providers } from './providers';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

## Client-Side Usage

### Login / Logout

```tsx
'use client';
import { usePrivy } from '@privy-io/react-auth';

export function LoginButton() {
  const { ready, authenticated, login, logout, user } = usePrivy();

  if (!ready) return null;

  if (authenticated) {
    return (
      <div>
        <span>{user?.email?.address ?? user?.wallet?.address}</span>
        <button onClick={logout}>Sign out</button>
      </div>
    );
  }

  return <button onClick={login}>Sign in</button>;
}
```

### Access Solana Wallet

```tsx
'use client';
import { useSolanaWallets } from '@privy-io/react-auth/solana';

export function WalletAddress() {
  const { wallets } = useSolanaWallets();
  const wallet = wallets[0]; // first connected/embedded wallet

  return <span>{wallet?.address ?? 'No wallet'}</span>;
}
```

### Sign a Transaction (Embedded Wallet)

```tsx
import { useSolanaWallets } from '@privy-io/react-auth/solana';
import { Transaction } from '@solana/web3.js';

const { wallets } = useSolanaWallets();
const wallet = wallets.find(w => w.walletClientType === 'privy');

// Sign (no user prompt with noPromptOnSignature: true)
const signedTx = await wallet.signTransaction(transaction as Transaction);
```

### Get Auth Token (for API calls)

```tsx
import { usePrivy } from '@privy-io/react-auth';

const { getAccessToken } = usePrivy();
const token = await getAccessToken();

const res = await fetch('/api/protected', {
  headers: { Authorization: `Bearer ${token}` },
});
```

## Route Protection

### Middleware (edge-compatible)

```ts
// middleware.ts
import { NextRequest, NextResponse } from 'next/server';

const PUBLIC_PATHS = [
  '/',
  '/login',
  '/api/webhooks',
  '/_next',
  '/favicon.ico',
];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isPublic = PUBLIC_PATHS.some(p => pathname.startsWith(p));
  if (isPublic) return NextResponse.next();

  // Privy sets this cookie after login
  const token = req.cookies.get('privy-token')?.value;
  if (!token) {
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
```

### Server-Side Verification (API Routes)

```ts
// lib/privy.ts
import { PrivyClient } from '@privy-io/server-auth';

export const privy = new PrivyClient(
  process.env.NEXT_PUBLIC_PRIVY_APP_ID!,
  process.env.PRIVY_APP_SECRET!,
);

// Helper for API routes
export async function getAuthUser(req: Request) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) return null;

  try {
    const { userId } = await privy.verifyAuthToken(token);
    const user = await privy.getUser(userId);
    return user;
  } catch {
    return null;
  }
}
```

```ts
// app/api/protected/route.ts
import { getAuthUser } from '@/lib/privy';

export async function GET(req: Request) {
  const user = await getAuthUser(req);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  return Response.json({ userId: user.id });
}
```

### Client-Side Guard Component

```tsx
'use client';
import { usePrivy } from '@privy-io/react-auth';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { ready, authenticated } = usePrivy();
  const router = useRouter();

  useEffect(() => {
    if (ready && !authenticated) router.replace('/login');
  }, [ready, authenticated, router]);

  if (!ready || !authenticated) return null;
  return <>{children}</>;
}
```

## Plan Gating

Store the user's plan in Redis, check it server-side:

```ts
// lib/plans.ts
import { redis } from './redis';

export type Plan = 'free' | 'pro' | 'enterprise';

export async function getUserPlan(userId: string): Promise<Plan> {
  const plan = await redis.get<Plan>(`user:${userId}:plan`);
  return plan ?? 'free';
}

export async function setUserPlan(userId: string, plan: Plan) {
  await redis.set(`user:${userId}:plan`, plan);
}
```

```ts
// In a protected API route:
const user = await getAuthUser(req);
if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

const plan = await getUserPlan(user.id);
if (plan === 'free') return Response.json({ error: 'Upgrade required' }, { status: 403 });
```

## Login Page Pattern

```tsx
// app/login/page.tsx
'use client';
import { usePrivy } from '@privy-io/react-auth';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

export default function LoginPage() {
  const { ready, authenticated, login } = usePrivy();
  const router = useRouter();
  const params = useSearchParams();

  useEffect(() => {
    if (ready && authenticated) {
      router.replace(params.get('next') ?? '/dashboard');
    }
  }, [ready, authenticated, router, params]);

  return (
    <div className="flex items-center justify-center min-h-screen">
      <button
        onClick={login}
        disabled={!ready}
        className="px-6 py-3 bg-purple-600 text-white rounded-lg"
      >
        Sign in
      </button>
    </div>
  );
}
```

## Common Issues

| Issue | Fix |
|-------|-----|
| `privy-token` cookie not set | Ensure `PrivyProvider` wraps the page; check `loginMethods` include the method used |
| Embedded wallet not created | Set `createOnLogin: 'users-without-wallets'` in config |
| Server auth failing | Confirm `PRIVY_APP_SECRET` is set (server-only, no `NEXT_PUBLIC_` prefix) |
| Wallet connect not showing | Import `toSolanaWalletConnectors` and pass to `externalWallets` |
| Sign prompt appearing | Set `noPromptOnSignature: true` in `embeddedWallets` config |
