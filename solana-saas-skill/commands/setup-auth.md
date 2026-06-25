# Command: /setup-auth

Scaffold Privy authentication into an existing Next.js 15 (App Router) project.

## Steps

### 1. Install packages

```bash
npm install @privy-io/react-auth @privy-io/server-auth
```

### 2. Add environment variables

Add to `.env.local`:

```bash
NEXT_PUBLIC_PRIVY_APP_ID=        # from dashboard.privy.io → your app → App ID
PRIVY_APP_SECRET=                # from dashboard.privy.io → your app → App Secret
```

### 3. Create providers.tsx

Create `app/providers.tsx`:

```tsx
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
        appearance: { theme: 'dark' },
        externalWallets: { solana: { connectors: solanaConnectors } },
        embeddedWallets: {
          createOnLogin: 'users-without-wallets',
          noPromptOnSignature: true,
        },
      }}
    >
      {children}
    </PrivyProvider>
  );
}
```

### 4. Wrap layout

Update `app/layout.tsx` to import and use Providers:

```tsx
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

### 5. Create middleware

Create `middleware.ts` at project root:

```ts
import { NextRequest, NextResponse } from 'next/server';

const PUBLIC_PATHS = ['/', '/login', '/api/webhooks'];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isPublic = PUBLIC_PATHS.some(p => pathname === p || pathname.startsWith(p + '/'));
  if (isPublic) return NextResponse.next();

  const token = req.cookies.get('privy-token')?.value;
  if (!token) {
    const url = new URL('/login', req.url);
    url.searchParams.set('next', pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
```

### 6. Create server auth helper

Create `lib/privy.ts`:

```ts
import { PrivyClient } from '@privy-io/server-auth';

export const privy = new PrivyClient(
  process.env.NEXT_PUBLIC_PRIVY_APP_ID!,
  process.env.PRIVY_APP_SECRET!,
);

export async function getAuthUser(req: Request) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) return null;
  try {
    const { userId } = await privy.verifyAuthToken(token);
    return await privy.getUser(userId);
  } catch {
    return null;
  }
}
```

### 7. Create login page

Create `app/login/page.tsx`:

```tsx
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
    <main className="flex min-h-screen items-center justify-center">
      <button
        onClick={login}
        disabled={!ready}
        className="rounded-lg bg-purple-600 px-8 py-3 text-white disabled:opacity-50"
      >
        Sign in
      </button>
    </main>
  );
}
```

### 8. Verify setup

- Run `npm run dev`
- Visit `/dashboard` — should redirect to `/login`
- Click Sign in — Privy modal should appear
- Log in with email or wallet
- Should redirect back to `/dashboard`

## Privy Dashboard Configuration Checklist

- [ ] Login methods: Email + Wallet enabled
- [ ] Embedded wallets: enabled, Solana chain
- [ ] Allowed origins: add `http://localhost:3000` (dev) and your production domain
- [ ] Appearance: set theme to dark, accent color to match brand
