# Solana money-safety (the part the EVM-centric papers miss)

The academic work (P1/P2) is EVM-first. Running an x402 seller on **Solana** adds
failure modes that cost real funds and that no happy-path guide warns about. These
are production lessons from a live multi-rail seller.

## 1. base58 is CASE-SENSITIVE — never lowercase it · `R1` (CRITICAL)

EVM addresses are hex; many SDKs reflexively `.toLowerCase()` them for
comparison/normalization. Solana addresses (`payTo`, the USDC **SPL mint**,
`feePayer`) are **base58 and case-sensitive**. Lowercasing one produces a
*different, usually invalid* address. There is no chargeback: **funds are lost**.

```js
// WRONG — corrupts the destination on Solana
payTo: String(req.payTo).toLowerCase(),

// RIGHT — gate EVM normalization behind an SVM check
const svm = String(req.network).startsWith("solana");
payTo: svm ? req.payTo : String(req.payTo).toLowerCase(),
```

Rule: any normalization that touches an address must branch on the rail. The
checker flags an unguarded lowercase of `payTo|asset|mint|feePayer`.

## 2. Solana x402 field shape (CDP "exact" scheme)

A Solana rail requirement differs from Base only in rail-specific fields:

| Field | Base (EVM) | Solana (SVM) |
|---|---|---|
| `network` | `eip155:8453` | `solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp` (CAIP-2) |
| `asset` | USDC contract (hex) | USDC **SPL mint** (base58) |
| `payTo` | hex address | base58 address |
| `extra` | EIP-712 domain | `{ feePayer }` — facilitator sponsors gas |
| `maxAmountRequired` / `amount` | atomic (6 decimals) | **identical** atomic value |

The `feePayer` lets the facilitator sponsor the network fee so the agent needs
only USDC, not SOL. Keep all four base58 values exactly as provided.

## 3. Multi-rail parity — derive, don't duplicate · `R7` (HIGH)

When a 402 advertises Base **and** Solana, both must charge the **same dollar
amount** (I2). Don't hardcode two literals that can drift — derive the second
rail's atomic amount from the first:

```js
const atomic = String(base.maxAmountRequired); // single source of truth
const solanaRail = { ...base, network: SOLANA_NET, payTo: SOLANA_PAYTO,
                     asset: SOLANA_MINT, extra: { feePayer: SOLANA_FEEPAYER },
                     maxAmountRequired: atomic, amount: atomic };
```

This also makes the invariant **parity-by-construction**: there is no code path
where the rails disagree.

## 4. Don't trust the buyer-echoed rail

The buyer picks a rail and echoes it back. Re-select the requirement
**server-side** from the payload's `network`; never settle against a buyer-supplied
`payTo`/`asset`. (This is the Context-Binding hygiene from `01-invariants.md`,
applied to rail selection.)

## 5. Verify your own 402, on-chain, before trusting any SDK

A correct multi-rail 402 is publicly inspectable — do it for your own endpoint:

```bash
curl -i https://your-seller.example/api/paid-route
# accepts[] should list each rail with the SAME atomic amount,
# Solana payTo/asset in correct base58 case, extra.feePayer present.
```

If the two rails show different amounts, or a Solana address looks lowercased,
stop and fix before going live.
