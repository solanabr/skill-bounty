# Rate Limiting — Upstash Ratelimit

Protect your API routes from abuse with serverless-compatible rate limiting backed by Upstash Redis.

## Installation

```bash
npm install @upstash/ratelimit @upstash/redis
```

## Setup

### 1. Create Upstash Redis Database

- https://console.upstash.com → New Database → choose Global (lowest latency)
- Copy `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`

### 2. Environment Variables

```bash
UPSTASH_REDIS_REST_URL=https://xxx.upstash.io
UPSTASH_REDIS_REST_TOKEN=AXxx...
```

## Core Limiters

### Sliding Window (default — most fair)

```ts
// lib/ratelimit.ts
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

const redis = Redis.fromEnv();

// 10 requests per 10 seconds per identifier
export const ratelimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(10, '10 s'),
  analytics: true, // enables Upstash dashboard analytics
  prefix: 'rl', // key prefix in Redis
});

// Stricter limit for expensive endpoints
export const strictRatelimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(5, '60 s'),
  analytics: true,
  prefix: 'rl:strict',
});

// Per-user limit for authenticated routes
export const userRatelimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(100, '60 s'),
  analytics: true,
  prefix: 'rl:user',
});
```

### Fixed Window

```ts
// Cheaper, but allows burst at window boundary
export const fixedRatelimit = new Ratelimit({
  redis,
  limiter: Ratelimit.fixedWindow(50, '1 m'),
  analytics: true,
});
```

### Token Bucket (smooths bursts)

```ts
// 10 tokens, refills 5 per 10s
export const tokenBucket = new Ratelimit({
  redis,
  limiter: Ratelimit.tokenBucket(10, '10 s', 5),
  analytics: true,
});
```

## Usage in API Routes

### Basic IP-Based Limiting

```ts
// app/api/some-route/route.ts
import { ratelimit } from '@/lib/ratelimit';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim()
    ?? req.headers.get('x-real-ip')
    ?? 'anonymous';

  const { success, limit, reset, remaining } = await ratelimit.limit(ip);

  if (!success) {
    return NextResponse.json(
      { error: 'Too many requests' },
      {
        status: 429,
        headers: {
          'X-RateLimit-Limit': String(limit),
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': String(reset),
          'Retry-After': String(Math.ceil((reset - Date.now()) / 1000)),
        },
      },
    );
  }

  // ... handle request
  return NextResponse.json({ ok: true }, {
    headers: {
      'X-RateLimit-Limit': String(limit),
      'X-RateLimit-Remaining': String(remaining),
      'X-RateLimit-Reset': String(reset),
    },
  });
}
```

### Per-User Limiting (Authenticated Routes)

```ts
import { userRatelimit, ratelimit } from '@/lib/ratelimit';
import { getAuthUser } from '@/lib/privy';

export async function POST(req: Request) {
  const user = await getAuthUser(req);

  // Use user ID if authenticated, fall back to IP
  const identifier = user
    ? `user:${user.id}`
    : (req.headers.get('x-forwarded-for') ?? 'anonymous');

  const limiter = user ? userRatelimit : ratelimit;
  const { success } = await limiter.limit(identifier);

  if (!success) {
    return Response.json({ error: 'Rate limited' }, { status: 429 });
  }

  // ... handle request
}
```

### Plan-Based Limits

```ts
// lib/ratelimit.ts
import { getUserPlan } from './plans';

const PLAN_LIMITS = {
  free: { requests: 10, window: '60 s' },
  pro: { requests: 100, window: '60 s' },
  enterprise: { requests: 1000, window: '60 s' },
} as const;

export async function checkPlanRateLimit(userId: string) {
  const plan = await getUserPlan(userId);
  const { requests, window } = PLAN_LIMITS[plan];

  const limiter = new Ratelimit({
    redis: Redis.fromEnv(),
    limiter: Ratelimit.slidingWindow(requests, window),
    prefix: `rl:plan:${plan}`,
  });

  return limiter.limit(userId);
}
```

## Middleware Rate Limiting (Edge)

Apply globally before routes are hit:

```ts
// middleware.ts
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { NextRequest, NextResponse } from 'next/server';

const redis = Redis.fromEnv();
const limiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(30, '10 s'),
  analytics: true,
  prefix: 'rl:middleware',
});

// Only rate-limit API routes in middleware
const API_PATTERN = /^\/api\//;

export async function middleware(req: NextRequest) {
  if (API_PATTERN.test(req.nextUrl.pathname)) {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'anonymous';
    const { success } = await limiter.limit(ip);

    if (!success) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/api/:path*'],
};
```

## Multi-Limit Pattern

Run multiple limiters simultaneously for layered protection:

```ts
async function checkLimits(userId: string, ip: string) {
  const [ipResult, userResult] = await Promise.all([
    ratelimit.limit(ip),        // Per-IP limit
    userRatelimit.limit(userId), // Per-user limit
  ]);

  return ipResult.success && userResult.success;
}
```

## Caching Ratelimit Instances

Ratelimit instances are cheap to create but avoid creating them inside hot paths. Always define them at module level:

```ts
// Good: module-level
export const ratelimit = new Ratelimit({ ... });

// Bad: per-request
export async function GET(req: Request) {
  const ratelimit = new Ratelimit({ ... }); // creates new instance each request
}
```

## Common Issues

| Issue | Fix |
|-------|-----|
| `UPSTASH_REDIS_REST_URL` not found | Use `Redis.fromEnv()` — reads env vars automatically |
| Edge runtime error | `@upstash/ratelimit` + `@upstash/redis` are edge-compatible; don't import Node.js modules alongside them |
| Limits not resetting | Check you're using the right window string format: `'10 s'`, `'1 m'`, `'1 h'`, `'1 d'` |
| Anonymous users sharing limit | Combine IP + user agent for better fingerprinting: `${ip}:${userAgent.slice(0,20)}` |
| Analytics not showing | Add `analytics: true` to the Ratelimit config |
