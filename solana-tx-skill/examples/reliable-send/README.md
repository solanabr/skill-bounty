# reliable-send — runnable reference + tx-doctor

The executable companion to the `solana-tx` skill. It turns the skill's prose into:

1. **`reliableSend()`** — a drop-in primitive implementing the standard send pipeline (simulate → right-size CU → account-scoped fee with ceiling → send/confirm/re-broadcast → rebuild-on-expiry, stop-on-program-error).
2. **A pure, unit-tested core** (`src/core/`) — the CU-sizing, fee-clamping, and failure-classification logic, with **27 passing tests** and a strict typecheck against the real `@solana/kit` types.
3. **`tx-doctor`** — a CLI that diagnoses why a transaction didn't land, using the same decision tree the skill documents.

Everything is **dry-run / read-only by default** — nothing here spends funds without you wiring a signer and calling `reliableSend` explicitly.

## Layout

```
src/core/computeBudget.ts   CU sizing + fee math        (pure, tested)
src/core/feeOracle.ts       clamp / percentile / stepUp (pure, tested)
src/core/diagnose.ts        failure classifier          (pure, tested)
src/feeSources.ts           Helius / native / Jito tip floor (network)
src/reliableSend.ts         the Kit send pipeline        (reference)
bin/tx-doctor.ts            diagnostic CLI
tests/core.test.ts          vitest suite
```

## Quickstart

```bash
npm install
npm run typecheck     # tsc --noEmit (strict, against real @solana/kit types)
npm test              # vitest — 27 tests over the pure core
```

## tx-doctor

Offline (classify a known error/log — no network):

```bash
npx tsx bin/tx-doctor.ts --err '{"InstructionError":[1,"ComputeBudgetExceeded"]}'
# → CONFIG · CU limit too low · estimate from sim × 1.1 · read skill/compute-budget.md
```

Live (inspect a real signature):

```bash
SOLANA_RPC_URL=https://your-rpc npx tsx bin/tx-doctor.ts <signature>
# fetches status + metadata, classifies expiry vs deterministic vs config, prints the fix
```

## Using reliableSend

```ts
import { reliableSend } from "./src/reliableSend.js";
import { heliusPriorityFee } from "./src/feeSources.js";

const signature = await reliableSend({
  rpcUrl: process.env.SOLANA_RPC_URL!,
  feePayer,                       // a @solana/kit TransactionSigner
  buildInstructions: () => myInstructions,
  priorityFeeRaw: 50_000,         // from your oracle; gets clamped
  feeBounds: { ceiling: 200_000 },// MANDATORY ceiling
  commitment: "confirmed",
});
```

The fee, CU, and retry behavior are governed by the tested `core` functions, so the risky decisions are the covered ones.

## License

MIT.
