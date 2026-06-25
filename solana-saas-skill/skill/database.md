# Database & Caching — Upstash Redis

Upstash Redis is the default for Solana SaaS: serverless, pay-per-request, no cold starts, edge-compatible.

## Installation

```bash
npm install @upstash/redis
```

## Setup

```ts
// lib/redis.ts
import { Redis } from '@upstash/redis';

export const redis = Redis.fromEnv();
// Reads UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN automatically
```

## Core Patterns

### Cache-Aside

```ts
export async function getCached<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttl = 60,
): Promise<T> {
  const cached = await redis.get<T>(key);
  if (cached !== null) return cached;

  const fresh = await fetcher();
  await redis.setex(key, ttl, fresh);
  return fresh;
}

// Usage:
const data = await getCached(
  `market:${marketId}`,
  () => fetchMarketFromChain(marketId),
  30, // 30s TTL
);
```

### Invalidate Cache

```ts
await redis.del(`market:${marketId}`);

// Invalidate by pattern (use sparingly — scans are O(N))
// Better: track related keys in a Set
await redis.sadd(`cache:market:${marketId}:keys`, key);
// On invalidation:
const keys = await redis.smembers(`cache:market:${marketId}:keys`);
if (keys.length) await redis.del(...keys, `cache:market:${marketId}:keys`);
```

### User Session / State Storage

```ts
// Store user state that doesn't need a full DB
interface UserState {
  plan: string;
  subscriptionId?: string;
  creditsUsed: number;
  lastSeen: number;
}

export async function getUserState(userId: string): Promise<UserState | null> {
  return redis.get<UserState>(`user:${userId}:state`);
}

export async function setUserState(userId: string, state: Partial<UserState>) {
  const current = (await getUserState(userId)) ?? {
    plan: 'free',
    creditsUsed: 0,
    lastSeen: Date.now(),
  };
  await redis.set(`user:${userId}:state`, { ...current, ...state, lastSeen: Date.now() });
}
```

### Counters & Usage Tracking

```ts
// Increment and expire atomically
export async function trackUsage(userId: string, month: string): Promise<number> {
  const key = `usage:${userId}:${month}`;
  const count = await redis.incr(key);
  if (count === 1) {
    // Set expiry on first increment (keep 2 months of history)
    await redis.expire(key, 60 * 60 * 24 * 60);
  }
  return count;
}

export async function getUsage(userId: string, month: string): Promise<number> {
  return (await redis.get<number>(`usage:${userId}:${month}`)) ?? 0;
}

// Current month usage
const month = new Date().toISOString().slice(0, 7); // '2026-06'
const used = await trackUsage(userId, month);
```

### Leaderboard (Sorted Set)

```ts
// Add/update score
await redis.zadd('leaderboard:global', { score: points, member: userId });

// Get top 10
const top10 = await redis.zrange('leaderboard:global', 0, 9, { rev: true, withScores: true });

// Get user rank
const rank = await redis.zrevrank('leaderboard:global', userId);
```

### Queue / Job List

```ts
// Push job to queue
await redis.rpush('jobs:email', JSON.stringify({ to, subject, body }));

// Pop and process (worker)
const job = await redis.lpop<{ to: string; subject: string; body: string }>('jobs:email');
if (job) await sendEmail(job);
```

### Pub/Sub (Real-Time Updates)

```ts
// Publisher
await redis.publish('channel:market-update', JSON.stringify({ marketId, price }));

// Subscriber (use @upstash/redis with Next.js Server-Sent Events)
// Note: Upstash pub/sub uses REST polling, not WebSockets
const messages = await redis.subscribe('channel:market-update');
```

## Pipeline (Batch Operations)

```ts
// Execute multiple commands in one HTTP request
const pipe = redis.pipeline();
pipe.get(`user:${userId}:plan`);
pipe.get(`user:${userId}:subscription_id`);
pipe.incr(`stats:requests:${today}`);

const [plan, subscriptionId, requestCount] = await pipe.exec();
```

## Key Naming Conventions

```
user:{userId}:plan                 → string: 'free' | 'pro' | 'enterprise'
user:{userId}:subscription_id      → string: Lemon Squeezy subscription ID
user:{userId}:subscription_status  → string: 'active' | 'cancelled' | 'past_due'
user:{userId}:credits              → number: remaining credits
usage:{userId}:{YYYY-MM}           → number: requests this month
cache:{resource}:{id}              → any: cached resource data
rl:{identifier}                    → ratelimit (managed by @upstash/ratelimit)
leaderboard:{scope}                → sorted set
```

## TTL Reference

```ts
const TTL = {
  SHORT: 30,          // 30s — live prices, volatile data
  MEDIUM: 60 * 5,     // 5m — market data, user stats
  LONG: 60 * 60,      // 1h — user profiles, config
  DAY: 60 * 60 * 24,  // 24h — aggregated data
  WEEK: 60 * 60 * 24 * 7,
};
```

## When to Use Postgres Instead

Redis is wrong for:
- Financial records / audit logs (need durable, relational)
- Complex joins or aggregate queries
- Data that must survive Redis eviction
- More than ~1MB per value

For those cases, add **Neon** (serverless Postgres) or **PlanetScale** alongside Redis.

## Common Issues

| Issue | Fix |
|-------|-----|
| `UPSTASH_REDIS_REST_URL` undefined in middleware | Upstash env vars must be set in Vercel project settings, not just `.env.local` |
| `null` returned for existing key | Redis returns `null` for missing keys — always handle the null case |
| Pipeline result order | Pipeline results are returned in the same order as commands were added |
| JSON not auto-parsed | `@upstash/redis` auto-serializes/deserializes JSON — no `JSON.parse` needed |
| Key expired too early | Double-check TTL units (always seconds); `setex(key, 60, value)` = 60 seconds |
