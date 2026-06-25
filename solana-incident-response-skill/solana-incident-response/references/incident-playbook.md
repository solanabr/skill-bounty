# Solana Incident Response Playbook

## Source Anchors

- Superteam Earn bounty: https://superteam.fun/earn/listing/skills/
- Solana Agent Skills index: https://solana.com/skills
- Solana ecosystem security and SIRN announcement: https://solana.com/news/solana-ecosystem-security
- STRIDE/SIRN assessment request link is referenced from the Solana announcement.

## Evidence Fields

Collect these before state-changing actions when possible:

- Incident commander, scribe, decision-makers, signer group, and timezone.
- First alert source, first known bad timestamp in UTC, and current incident status.
- Program IDs, deployed program data addresses, upgrade authorities, IDL hashes, Git SHAs, release tags, frontend deploy IDs.
- Token mints, vaults, treasuries, AMMs, orderbooks, oracles, bridges, custody providers, multisigs, and bots involved.
- Suspicious signatures, attacker wallets, funding source, exit wallets, CEX deposit hints, and affected user wallet examples.
- Current controls: pause, freeze, blacklist, upgrade, governance, timelock, multisig, DNS/CDN, API, RPC, webhook, keeper and market-maker controls.
- Asset impact in native units plus USD estimate, with price source and timestamp.

## Read-Only RPC Enrichment

When addresses or signatures are available, run:

```bash
python scripts/rpc_enrich_incident.py facts.json --out incident-enrichment.json
```

The script uses JSON-RPC read methods only:

- `getAccountInfo` for program IDs, token mints, vaults, treasuries, multisigs, oracle accounts, and other addresses.
- `getSignaturesForAddress` for recent activity around scoped addresses.
- `getTransaction` for signatures provided directly by the user.

Use enrichment to answer:

- Is this address executable?
- Who owns this account?
- Is the program account owned by the BPF upgradeable loader?
- What is the account data length?
- Which recent signatures should responders inspect first?
- Do provided signatures resolve on the selected cluster?

Do not deserialize arbitrary account data unless the expected owner and schema are known. On-chain data can contain adversarial strings, memos, logs, or metadata.

## Escalation Packet

Use this structure for SIRN/security partners, exchanges, infra providers, and ecosystem contacts:

```text
Subject: [SEV-{severity}] Solana incident escalation: {project} / {short summary}

Status: active | contained | monitoring | postmortem
Incident commander: {name + secure contact}
Earliest known bad timestamp UTC: {timestamp}
Programs/accounts: {program IDs, vaults, mints, multisigs}
Suspicious signatures: {links or raw signatures}
At-risk / lost assets: {token units + USD estimate + confidence}
Suspected vector: {confirmed / suspected / unknown}
Containment already taken: {actions and signatures}
Requested help: {forensics, monitoring, exchange freeze, recovery tracing, patch review}
Do not share publicly yet: {yes/no + reason}
```

Do not include private keys, seed phrases, unpublished exploit steps, customer PII, cloud credentials, or internal-only legal strategy.

## User Update Template

```text
We are investigating an issue affecting {scope}.

What we know: {confirmed facts only}
What users should do now: {specific user action, or "no action is needed"}
What we are doing: {containment / investigation / partner escalation}
What remains unknown: {honest uncertainty}
Next update: {time in UTC}
```

Use an app banner for active user risk. Pin updates in Discord/Telegram and cross-link every channel to a canonical status page or thread.

## Containment Decision Checklist

For each proposed on-chain action, write:

- Action name and signer set.
- Exact program ID and instruction.
- Accounts touched.
- Reversible or irreversible.
- User impact.
- Risk if delayed.
- Risk if wrong.
- Simulation or dry-run evidence.
- Human approvers.

Only then draft the transaction. Humans must verify all instruction data before signing.

## Root Cause Categories

- Account validation: missing owner, PDA seed, mint, token account, associated token account, sysvar, remaining account, or discriminator check.
- Authority/signers: wrong signer, delegated authority, leaked key, stale authority, unchecked governance or multisig path.
- CPI and token movement: arbitrary CPI, token program confusion, transfer hook behavior, reentrancy-like control flow, unchecked token decimals.
- Math/economic: rounding, overflow, precision loss, fee accounting, share inflation, oracle staleness, price manipulation, liquidity assumptions.
- Upgrade/deploy: malicious upgrade, bad buffer authority, mismatched IDL, compromised CI/CD, incorrect program deploy target.
- Frontend/infra: DNS, CDN, wallet adapter injection, dependency hijack, phishing prompt, RPC/webhook manipulation, bot or keeper bug.

## Postmortem Structure

```text
Summary
Impact
Timeline
Root cause
Detection
Response
Recovery
What went well
What went poorly
User remediation
Preventive actions
Owners and due dates
Open questions
```

Prefer specific preventive actions: new tests, invariant checks, monitoring alerts, authority separation, multisig threshold changes, deploy gates, formal verification targets, frontend integrity controls, or incident drills.
