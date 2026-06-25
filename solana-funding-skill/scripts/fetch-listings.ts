#!/usr/bin/env -S npx tsx
/**
 * fetch-listings.ts — keyless discovery + first-pass triage for the Superteam Earn
 * human board. Read-only, public API, no scraping, no credentials. Prints a ranked
 * shortlist with red-flag warnings so a human can pick a target.
 *
 * Usage:  npx tsx scripts/fetch-listings.ts [--take 100] [--json]
 *
 * This is a STARTING POINT for discovery.md's "human board" source. It does not submit
 * anything. See skill/triage.md for the full reward-blind assessment a human should apply
 * on top of these mechanical red flags.
 */

interface Listing {
  id: string;
  slug: string;
  title: string;
  type: string;
  rewardAmount: number | null;
  token: string | null;
  compensationType: string | null;
  deadline: string | null;
  agentAccess: string | null;
  isWinnersAnnounced: boolean | null;
}

const args = process.argv.slice(2);
const take = Number(args[args.indexOf('--take') + 1]) || 100;
const asJson = args.includes('--json');

// Structural red flags from triage.md — auto-penalize listings that require social posting,
// video production, account creation, or depositing your own funds.
const RED_FLAGS: { label: string; re: RegExp }[] = [
  { label: 'social/X', re: /\b(twitter|tweet|thread|retweet|follow us|engagement|\bx post\b)\b/i },
  { label: 'video', re: /\b(video|youtube|tiktok|reel|vertical video)\b/i },
  { label: 'account/login', re: /\b(create an account|sign up|log ?in|kyc)\b/i },
  { label: 'deposit-own-funds', re: /\b(hold (a )?minimum|deposit|stake your own|hold \$\d)\b/i },
];

function flagsFor(title: string): string[] {
  return RED_FLAGS.filter((f) => f.re.test(title)).map((f) => f.label);
}

function daysLeft(deadline: string | null): number | null {
  if (!deadline) return null;
  const ms = new Date(deadline).getTime() - Date.now();
  return Number.isFinite(ms) ? Math.round(ms / 86_400_000) : null;
}

async function main() {
  // earn. host 308-redirects to superteam.fun; fetch() follows redirects by default.
  const res = await fetch(
    `https://earn.superteam.fun/api/listings?take=${take}&status=open`,
    { headers: { Accept: 'application/json', 'User-Agent': 'solana-funding-skill/1.0' } },
  );
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching listings`);
  const data = (await res.json()) as Listing[];
  if (!Array.isArray(data)) throw new Error('Unexpected response shape (expected an array)');

  const open = data.filter((l) => l && !l.isWinnersAnnounced);
  const rows = open
    .map((l) => ({
      title: l.title,
      type: l.type,
      reward: l.rewardAmount,
      token: l.token,
      agentAccess: l.agentAccess ?? 'HUMAN_ONLY',
      daysLeft: daysLeft(l.deadline),
      flags: flagsFor(l.title),
      slug: l.slug,
    }))
    // Clean (no red flags) first, then soonest deadline.
    .sort((a, b) => a.flags.length - b.flags.length || (a.daysLeft ?? 999) - (b.daysLeft ?? 999));

  if (asJson) {
    console.log(JSON.stringify(rows, null, 2));
    return;
  }

  console.log(`\nOpen Superteam Earn listings: ${rows.length}  (clean of red flags: ${rows.filter((r) => !r.flags.length).length})\n`);
  for (const r of rows) {
    const flag = r.flags.length ? `  ⚠ ${r.flags.join(', ')}` : '';
    const dl = r.daysLeft === null ? '—' : `${r.daysLeft}d`;
    console.log(
      `${(r.flags.length ? 'SKIP?' : 'look').padEnd(5)} ` +
        `${String(r.reward ?? '?').padStart(6)} ${(r.token ?? '').padEnd(5)} ` +
        `${dl.padStart(4)}  ${r.agentAccess.padEnd(13)} ${r.title.slice(0, 60)}${flag}`,
    );
  }
  console.log('\nNext: open the details endpoint for a "look" row, then run the full');
  console.log('reward-blind assessment in skill/triage.md before committing effort.\n');
}

main().catch((e) => {
  console.error('Error:', e instanceof Error ? e.message : e);
  process.exit(1);
});
