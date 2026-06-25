# TypeScript / Next.js Rules

Rules that apply automatically when working on Next.js 15 App Router projects.

## TypeScript

- Always use strict TypeScript — no `any` except at explicit API boundaries
- Prefer `type` over `interface` for plain data shapes; `interface` for extendable contracts
- Use `satisfies` operator for config objects: `const config = { ... } satisfies Config`
- Never use `as` casts when a proper type guard works
- Always type API route request bodies and response shapes

## Next.js App Router

- Server Components by default — only add `'use client'` when you need browser APIs, hooks, or event handlers
- Never fetch data in client components when a Server Component can do it
- Use `export const dynamic = 'force-dynamic'` on routes that must not be cached
- Use `export const revalidate = 60` for routes with time-based cache
- Never put secrets in `NEXT_PUBLIC_` env vars

## API Routes

- Always validate the HTTP method at the top of handler functions
- Always return typed JSON responses — never `return new Response(string)` for JSON
- Structure every API route: parse → auth → rate-limit → plan-check → logic → respond
- Use `export const runtime = 'nodejs'` for routes that use Node.js built-ins (crypto, fs)
- Use `export const runtime = 'edge'` for lightweight routes to reduce latency

```ts
// Good: typed response
return Response.json({ data: result }, { status: 200 });

// Bad: untyped string
return new Response(JSON.stringify(result));
```

## Error Handling

- API routes must catch errors and return structured JSON errors, never let them throw to the framework
- Always include HTTP status codes that match the semantic error (`401` not `400` for auth)
- Never expose internal error messages to the client — log them server-side, return a generic message

```ts
try {
  const result = await riskyOperation();
  return Response.json({ data: result });
} catch (err) {
  console.error('[route-name]', err);
  return Response.json({ error: 'Internal error' }, { status: 500 });
}
```

## React

- Always wrap `useSearchParams()` calls in `<Suspense>`
- Never call async functions directly in Server Components without `await`
- Prefer `useCallback` + `useMemo` only when there's a measured performance problem — not preemptively
- Always add `key` props when rendering lists

## Imports

- Use path aliases (`@/lib/...`, `@/components/...`) — never relative `../../../`
- Keep lib utilities pure — no React imports in `lib/` files

## File Naming

```
app/                    # Next.js App Router pages and layouts
  (auth)/               # Route groups (no URL segment)
  api/                  # API routes
lib/                    # Shared utilities (pure TS)
components/             # Shared React components
emails/                 # React Email templates
hooks/                  # Custom React hooks
types/                  # Shared TypeScript types
```

## Security Rules (Auto-Apply)

- Never interpolate user input into SQL queries — use parameterized queries
- Always use `timingSafeEqual` for HMAC/signature comparisons
- Always verify auth tokens server-side before any privileged operation
- Never trust `x-user-id` headers — derive user identity from the auth token only
- Sanitize all user input before storing or displaying it
- Set appropriate CORS headers — never `Access-Control-Allow-Origin: *` on authenticated routes

## Solana-Specific

- Never trust client-reported transaction signatures — verify on-chain server-side
- Cache all RPC calls with Upstash Redis (minimum 5s TTL) to avoid hammering the endpoint
- Use Helius or another dedicated RPC, never the public mainnet endpoint in production
- Always handle `null` account data — accounts may not exist on-chain

## Comments

- Write comments only when the WHY is non-obvious
- Never write comments that restate what the code already says
- One line max — no multi-paragraph comment blocks
