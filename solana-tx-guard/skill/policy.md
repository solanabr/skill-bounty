# Policy Configuration

Policy turns observations into decisions. Static analysis and simulation produce findings; policy decides which ones are hard **BLOCK**s. Everything is optional — an empty policy still runs full analysis and reports findings, it just won't escalate anything to BLOCK on its own (except the built-in fail-closed defaults below).

## The `Policy` object

```ts
interface Policy {
  maxLamportsOut?: number;          // cap on native SOL (lamports) leaving the owner; over => BLOCK
  recipientAllowlist?: string[];    // base58 addresses funds may go to; anything else => BLOCK
  programAllowlist?: string[];      // extra trusted program ids beyond the known-safe set
  allowUnverifiedPrograms?: boolean;// default false: unknown program => BLOCK. true => WARN only
  blockOnDelegation?: boolean;      // default true: Approve / SetAuthority / Assign => BLOCK
  blockOnAccountClose?: boolean;    // default true: CloseAccount => BLOCK
  ownerPubkey?: string;             // the agent's wallet; scopes drain detection + simulation
}
```

## Fail-closed defaults

With `policy = {}` (only `ownerPubkey` recommended), these are already on:

- **Unknown programs BLOCK** (`allowUnverifiedPrograms` defaults to false). The known-safe set is System, SPL Token, Token-2022, Associated Token Account, Memo, Compute Budget.
- **Delegation / authority handover BLOCK** (`blockOnDelegation` defaults true): `Approve`, `SetAuthority`, System `Assign`.
- **Account close BLOCK** (`blockOnAccountClose` defaults true): `CloseAccount`.

This is deliberate: an agent should refuse the dangerous-by-default actions unless you explicitly loosen them.

## Policy findings

| Finding code | Trigger | Severity |
|--------------|---------|----------|
| `POLICY_UNVERIFIED_PROGRAM` | program not in known/allowlisted set and `allowUnverifiedPrograms` false | critical |
| `POLICY_CAP_EXCEEDED` | max(static, simulated) owner SOL outflow > `maxLamportsOut` | critical |
| `POLICY_RECIPIENT_NOT_ALLOWED` | a SOL/token transfer targets an address not in `recipientAllowlist` | critical |
| `POLICY_DELEGATION_BLOCKED` | `Approve` / `SetAuthority` / `Assign` while `blockOnDelegation` on | critical |
| `POLICY_ACCOUNT_CLOSE_BLOCKED` | `CloseAccount` while `blockOnAccountClose` on | critical |

Any critical → verdict BLOCK.

## Recommended presets

### Autonomous agent handling user funds (strict)
```ts
{
  ownerPubkey: wallet.publicKey.toBase58(),
  maxLamportsOut: 0.25 * 1e9,                 // never move > 0.25 SOL in one tx
  recipientAllowlist: [treasury, knownDex],   // only these may receive funds
  allowUnverifiedPrograms: false,             // unknown programs blocked
  blockOnDelegation: true,
  blockOnAccountClose: true,
}
```
Pair with simulation (pass a `connection`) so the cap also catches simulated outflows.

### DeFi agent that must call DEX/lending programs
```ts
{
  ownerPubkey: wallet.publicKey.toBase58(),
  programAllowlist: [jupiter, orca, raydium], // trust specific protocols
  maxLamportsOut: 1 * 1e9,
  allowUnverifiedPrograms: false,             // still block everything else
}
```
Add only the program ids you actually integrate. Keep the list tight — each entry is trust you're extending.

### Dev / human-in-the-loop (relaxed, observe-only)
```ts
{
  ownerPubkey: wallet.publicKey.toBase58(),
  allowUnverifiedPrograms: true,              // unknown => WARN, not BLOCK
  blockOnDelegation: false,
  blockOnAccountClose: false,
}
```
Nothing auto-blocks; you rely on WARN escalation to a human. Good for tooling where a person approves each signature.

## How caps interact with simulation

`maxLamportsOut` is checked against `max(staticLamportsOut, simulatedOwnerOutflow)`. So even if a transfer amount is obfuscated and only shows up in the simulated balance drop, the cap still catches it — provided you passed a `connection` and `ownerPubkey`. See [simulate.md](simulate.md).

## Choosing the right knobs

- Handling real user funds, no human in the loop → **strict preset**, always.
- Need to call specific protocols → add their ids to `programAllowlist`, don't flip `allowUnverifiedPrograms`.
- Building dev tooling with review → **relaxed preset**, lean on WARN.
- Never disable `blockOnDelegation` for a fund-handling agent: a delegation is a *future* drain that simulation of *this* tx won't show as an outflow.
