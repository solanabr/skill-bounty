/**
 * Example: build a ledger, verify it, then tamper with one entry and watch verification fail.
 *
 *   npm run verify-chain
 *
 * Fully offline and deterministic — no network, no keys. Exits non-zero if behaviour is wrong, so it
 * doubles as a smoke test of the tamper-evidence guarantee.
 */

import { appendDecision, verifyChain, type Decision, type LedgerEntry } from "../../src/ledger.js";

function d(overrides: Partial<Decision>): Decision {
  return {
    agentId: "demo-agent",
    marketRef: "market-x",
    question: "Will X happen?",
    side: "yes",
    conviction: 0.6,
    inputs: { signal: 1 },
    rationale: "demo",
    decidedAt: "2026-06-30T00:00:00Z",
    ...overrides,
  };
}

const chain: LedgerEntry[] = [];
for (let i = 0; i < 4; i++) {
  chain.push(appendDecision(chain, d({ marketRef: `market-${i}`, conviction: 0.5 + i * 0.1 })));
}

const clean = verifyChain(chain);
console.log(`1. Clean chain (${chain.length} entries): verify ok=${clean.ok} brokenAt=${clean.brokenAt}`);
if (!clean.ok) {
  console.error("Unexpected: clean chain failed verification");
  process.exit(1);
}

// Tamper: an attacker rewrites the conviction on entry 1 in the stored log.
const tampered = chain.map((e) => ({ ...e, decision: { ...e.decision } }));
const original = tampered[1]!.decision.conviction;
tampered[1]!.decision.conviction = 0.99;
console.log(`2. Tampered entry 1 conviction ${original} -> 0.99 (without re-signing the chain)`);

const broken = verifyChain(tampered);
console.log(`3. Tampered chain: verify ok=${broken.ok} brokenAt=${broken.brokenAt} reason="${broken.reason}"`);

if (broken.ok || broken.brokenAt !== 1) {
  console.error("Unexpected: tampering was NOT detected at entry 1");
  process.exit(1);
}

console.log("\nResult: tamper-evidence holds — any edit to a committed decision breaks verification.");
