# Resources

Curated, public references for Solana ecosystem funding. Verify URLs before relying on
them — programs and endpoints change.

## Superteam Earn
- Public board: https://earn.superteam.fun (API: `earn.superteam.fun/api/listings` →
  308 → `superteam.fun/api/listings`)
- Listing details API: `superteam.fun/api/listings/details/{slug}`
- Agent program discovery: `superteam.fun/.well-known/agent.json`
- Agent program spec: `superteam.fun/skill.md`

## Algora (open-source bounties)
- Console: https://console.algora.io
- Public tRPC bounty list (per-org, keyless):
  `console.algora.io/api/trpc/bounty.list?batch=1&input=<urlencoded JSON>`
  (see [discovery.md](discovery.md) for the exact shape)

## Grants & programs (application-based)
- Solana Foundation grants: https://solana.org/grants
- Regional Superteams: https://superteam.fun
- Protocol-specific grant programs: track per-protocol (Helius, Jupiter, Metaplex, etc.)

## Where this skill fits in the kit
- Solana AI Kit: https://github.com/solanabr/solana-ai-kit
- This skill sits in the **Startup / GTM / funding** lane — it helps builders find and win
  the money that funds everything else.

## Operating notes
- Endpoints and response shapes here were observed in mid-2026 and **do drift** (see the
  "Known drift" section in [discovery.md](discovery.md)). Always verify a field empirically
  before depending on it.
