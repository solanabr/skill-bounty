/**
 * Emit the registry-ready reputation attestation — the evidence a SAID/Agent-Registry could consume.
 *
 *   npm run attest
 *
 * Ties the whole spine together on REAL data: build a hash-chained ledger from the illustrative decisions,
 * verify it, score it against the REAL captured Jupiter Predict outcomes, then bind chain-head + calibration
 * into one canonical, self-hashed attestation. Pure + offline. It does NOT push on-chain — the registry's
 * writable interface is unverified, so that step stays roadmap (see skill/integrations.md).
 */

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { appendDecision, verifyChain, type LedgerEntry, type Decision } from "../../src/ledger.js";
import { scoreCalibration, toScoredDecision, type ScoredDecision } from "../../src/calibration.js";
import { buildAttestation, verifyAttestation } from "../../src/attestation.js";

const here = dirname(fileURLToPath(import.meta.url));
const scoreDir = join(here, "..", "score-a-real-market");

const decisionsFile = JSON.parse(await readFile(join(scoreDir, "agent-decisions.json"), "utf8")) as {
  decisions: { marketId: string; question: string; side: "yes" | "no"; conviction: number }[];
};
const fixture = JSON.parse(await readFile(join(scoreDir, "fixtures", "captured-resolutions.json"), "utf8")) as {
  provenance: { source: string };
  markets: { marketId: string; result: "yes" | "no" }[];
};

// 1. Build a tamper-evident ledger from the recorded decisions.
const chain: LedgerEntry[] = [];
for (const d of decisionsFile.decisions) {
  const decision: Decision = {
    agentId: "illustrative-agent",
    marketRef: d.marketId,
    question: d.question,
    side: d.side,
    conviction: d.conviction,
    inputs: { source: "build-illustrative-decisions.ts (outcome-blind)" },
    rationale: "Illustrative outcome-blind conviction; see agent-decisions.json.",
    decidedAt: "2026-06-30T00:00:00Z",
  };
  chain.push(appendDecision(chain, decision));
}

// 2. Verify the chain is intact.
const verification = verifyChain(chain);

// 3. Score against REAL outcomes.
const resultById = new Map(fixture.markets.map((m) => [m.marketId, m.result]));
const scored: ScoredDecision[] = [];
for (const d of decisionsFile.decisions) {
  const result = resultById.get(d.marketId);
  if (result === "yes" || result === "no") scored.push(toScoredDecision({ side: d.side, conviction: d.conviction, result }));
}
const report = scoreCalibration(scored);

// 4. Bind it all into one self-addressing attestation.
const attestation = buildAttestation({
  agentId: "illustrative-agent",
  chain,
  report,
  outcomes: { source: fixture.provenance.source, resolvedMarkets: report.n },
  producedAt: new Date().toISOString(),
});

console.log("Ledger:", chain.length, "entries; verify ok =", verification.ok);
console.log("\nReputation attestation (registry-ready evidence):");
console.log(JSON.stringify(attestation, null, 2));
console.log("\nSelf-verify (recompute id over the body):", verifyAttestation(attestation).ok);
console.log("\nNot pushed on-chain: the registry's writable interface is unverified — roadmap (integrations.md).");
