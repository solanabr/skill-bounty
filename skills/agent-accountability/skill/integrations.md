# Integrations

What's shipped (GO) vs documented-but-not-built (ROADMAP). The rule: an integration is only shipped if
its interface was verified to current; otherwise it is a clearly-labeled roadmap item, never broken code.

## GO — shipped and verified

### MCP read-path tool
Expose the **read** path over MCP so a human can ask an assistant "is my agent trustworthy?" and get an
answer grounded in the agent's own ledger and real outcomes. Read-only — nothing signs or mutates.

Reference: [`src/mcp-server.ts`](../src/mcp-server.ts). Verified against `@modelcontextprotocol/sdk@1.29.0`.

| Tool | Input | Returns |
|------|-------|---------|
| `verify_chain` | `{ chain: LedgerEntry[] }` | `{ ok, brokenAt, reason }` |
| `score_calibration` | `{ decisions: { side, conviction, marketYesPriceUsdMicro, result }[] }` | Brier / edge / Sharpe report |

```bash
npx tsx src/mcp-server.ts   # serves over stdio
```

Register it with any MCP client (e.g. add to `.mcp.json`). Because both tools are pure reads, it is safe
to expose without wallet access.

### Reversal / superseding verdict
A first-class accountability feature, not an add-on: an agent that changes its mind appends a new
decision with `supersedes: <index>`. History is retained and linked.

```ts
const reversal = appendDecision(chain, { ...newView, supersedes: 0 });
chain.push(reversal); // chain still verifies; entry 0 is preserved
```

This turns "the agent quietly changed course" into a public, verifiable, on-chain-anchorable record.

### x402 pay-per-verify
Charge a micro-USDC fee to run the read path (verify a ledger / score an agent) over HTTP, settling on
Solana via x402. **Promoted from roadmap to GO** once a Solana facilitator became verifiable.

Reference: [`src/x402-server.ts`](../src/x402-server.ts). Verified 2026-06-30 against
[`x402-solana@2.0.4`](https://www.npmjs.com/package/x402-solana) (published 2026-02-16) — `X402PaymentHandler`
(`extractPayment` / `createPaymentRequirements` / `create402Response` / `verifyPayment` / `settlePayment`),
v2 `PAYMENT-SIGNATURE` header, `getDefaultTokenAsset` for the USDC mint (not hardcoded).

```bash
# x402 is OPTIONAL — its Solana stack is not pulled by the core spine. Install it only to run the server:
npm install x402-solana @solana/web3.js @solana/spl-token
X402_TREASURY_ADDRESS=<wallet> X402_FACILITATOR_URL=<facilitator> npm run x402-serve
# POST /verify-chain  POST /score   (GET /healthz is free)
```

These three packages are **not installed by default** and are loaded **lazily** (dynamic import) only when
the server runs, so spine-only users never carry a second Solana SDK (the spine uses `@solana/kit`). The
project type-checks and the spine runs with x402 absent; running the server without it throws one clear
install error. Nothing is hardcoded (network, treasury, facilitator, price, RPC, keys are env). The same
pure read path is sold — nothing signs an agent decision. A live 402 challenge **and** settlement need a
reachable facilitator + a real treasury; no facilitator response or settlement signature is ever
fabricated (a settlement `transaction` appears only when a real on-chain payment settled).

### Reputation attestation (registry-ready evidence)
Bind the tamper-evident chain head + calibration-over-real-outcomes into one canonical, self-hashed
attestation — the evidence a SAID / Agent Registry could consume.

Reference: [`src/attestation.ts`](../src/attestation.ts) · demo: `npm run attest`. The `attestationId` is a
self-addressing sha256 over the canonical body, so anyone can recompute it to confirm the record was not
altered.

> Novelty note: SAID / Agent Registry provide **identity and self-reported/aggregated reputation**. None
> compute **outcome-grounded calibration** (Brier vs market-implied probability + real resolution). This
> skill is complementary: it produces the *evidence* such a registry could consume.

## ROADMAP — documented, not built (interfaces not verified to current)

### On-chain push of the attestation to SAID / Agent Registry
The attestation artifact is built and self-verifying (above), but **pushing** it on-chain awaits a
verified writable interface. The Reputation Registry's program id + IDL + instruction args are not
confirmed from a primary source, so shipping a write instruction now would mean guessing — it stays
roadmap (and a real push would also need a funded wallet, like the anchor). Revisit by verifying the
current registry program/IDL before implementing.

### Out of scope (do not build)
ZK policy-compliance proofs and TEE-sealed inference — see [docs/roadmap.md](../docs/roadmap.md). Mentioned
to signal depth; intentionally unbuilt for this scope.
