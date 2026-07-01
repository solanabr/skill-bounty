# Oracle Exploit Incidents — What Failed and How to Prevent It

Reference case studies for understanding what oracle safety failures look like in practice. These are real events with real loss figures — not hypotheticals.

---

## Incident 1: Mango Markets — October 2022 (~$114M)

### What happened
Avraham Eisenberg executed a coordinated oracle manipulation attack on Mango Markets, a Solana-based margin trading protocol.

**Attack sequence:**
1. Eisenberg opened a large MNGO/USDC perpetual long position on Mango using Account A.
2. Simultaneously, he took the opposing short position with Account B.
3. He then purchased large amounts of MNGO on spot markets (Serum DEX), driving the spot price up significantly — the MNGO/USDC oracle at the time derived its price from the on-chain Serum order book, not from Pyth or Switchboard.
4. The oracle price of MNGO surged. Account A's collateral value (MNGO perp long) inflated accordingly.
5. Using Account A's now-inflated "collateral," Eisenberg borrowed the majority of every token in the Mango treasury — approximately $114M total.
6. The loans were never repayable. The borrowed funds were withdrawn. Mango became insolvent.

**What oracle checks would have caught this:**

| Check | Would have triggered |
|---|---|
| Velocity check (>10% per slot) | ✅ Yes — MNGO price moved 5-10x in minutes |
| Confidence interval width check | ✅ Yes — Serum TWAP confidence was extremely wide during the attack |
| Cross-feed reconciliation (Pyth) | ✅ Yes — Pyth's externally-sourced MNGO price would not have reflected the artificial Serum spike as sharply |
| Max borrow against volatile collateral | ✅ Yes — a collateral concentration limit would have capped exposure |

**Primary lesson:** Deriving oracle prices from on-chain DEXes (AMMs, order books) creates a circular dependency — the protocol's own liquidity affects the oracle, which affects the protocol. External oracles (Pyth, Switchboard) with off-chain data sources break this circularity. If you must use on-chain price references, use a long TWAP (time-weighted average price) — not a spot or short TWAP.

---

## Incident 2: Nirvana Finance — July 2022 (~$3.5M)

### What happened
The Nirvana protocol's ANA token and NIRV stablecoin used an algorithmic price mechanism tied to on-chain liquidity. An attacker used a flash loan to manipulate the bonding curve price, minted NIRV at the inflated price, then drained the treasury.

**What oracle checks would have caught this:**

| Check | Would have triggered |
|---|---|
| Flash loan detection (transaction-scoped price change) | ✅ Yes — price moved and was consumed within a single transaction |
| Velocity check (per-slot delta) | ✅ Yes — the price manipulation was extreme and brief |
| External oracle cross-check | ✅ Yes — Pyth would not have reflected the flash-loan-inflated ANA price |

**Primary lesson:** Any oracle price derived from on-chain state (bonding curves, AMM reserves, order books) can be manipulated within a single transaction via flash loans. These prices must never be the sole source for protocol-critical operations. Always cross-reference with an external oracle for economic actions.

---

## Incident 3: Solend — USDC Depeg Events (2022–2023)

### What happened
During periods of USDC market stress (including the Silicon Valley Bank crisis in March 2023), USDC briefly traded at $0.87–$0.95 on secondary markets. Some Solana lending protocols experienced cascading liquidations because their oracle prices reflected the depeg accurately and rapidly while other parts of their system assumed USDC = $1.00.

**This is the inverse problem:** the oracle was correct (USDC really was depegging) but the protocol had hardcoded $1.00 assumptions in collateral ratio calculations.

**What this teaches:**
- Never hardcode stablecoin prices. Always read from an oracle.
- But also: apply confidence interval checks — during the USDC depeg, confidence intervals on USDC/USD feeds widened dramatically. A protocol that rejected oracles with `conf/price > 1%` would have halted USDC-denominated operations during the peak uncertainty period, which is the correct behavior.
- Velocity limits on stablecoins should be tighter than on volatile assets — a 5% move on USDC in one slot is a red flag, not a normal market move.

---

## Common failure pattern across all incidents

```
Incident → Attack surface used
─────────────────────────────────────────────────
Mango Markets  → On-chain DEX oracle (no external validation)
Nirvana        → Bonding curve oracle (flash-loan-manipulable, intra-tx)
Solend depeg   → Hardcoded price assumption (ignored real oracle data)

All three failures share a root cause:
"The protocol trusted a price it should have questioned."

The five-gate model in SKILL.md is designed so that at least
one gate would have stopped each of these attacks.
```

---

## How to use this file

When reviewing an existing oracle integration:

1. Identify where the oracle price enters your system (which instruction, which account).
2. Map each of the five gates against the code — which ones are implemented, which are missing.
3. For each missing gate, estimate the worst-case loss if an attacker exploits the gap (max borrow position × potential price delta).
4. Prioritize implementing gates in order of loss potential: liquidation paths first, then borrow, then deposit/withdraw.

When writing new oracle integration:

1. Start from `manipulation.md` `oracle_guard()` function — it implements all five gates in one call.
2. Parameterize by `OperationType` to enforce stricter rules for higher-risk paths.
3. Test with the adversarial fixtures in the test suite (see repository `tests/` directory).
