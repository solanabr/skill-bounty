import { describe, it, expect } from "vitest";
import { buildAttestation, verifyAttestation } from "../src/attestation.js";
import { appendDecision, type LedgerEntry, type Decision } from "../src/ledger.js";
import { scoreCalibration } from "../src/calibration.js";

function chainOf(n: number): LedgerEntry[] {
  const chain: LedgerEntry[] = [];
  const base: Decision = { agentId: "agent-1", marketRef: "m", question: "Q?", side: "yes", conviction: 0.7, inputs: {}, rationale: "test", decidedAt: "2026-06-30T00:00:00Z" };
  for (let i = 0; i < n; i++) chain.push(appendDecision(chain, { ...base, marketRef: `m-${i}` }));
  return chain;
}

const report = scoreCalibration([
  { pAgentYes: 0.7, pMarketYes: null, outcomeYes: 1 },
  { pAgentYes: 0.3, pMarketYes: null, outcomeYes: 0 },
]);
const args = { agentId: "agent-1", chain: chainOf(3), report, outcomes: { source: "jupiter-predict", resolvedMarkets: 89 }, producedAt: "2026-06-30T12:00:00Z" };

describe("reputation attestation", () => {
  it("binds the chain head, entry count, and calibration over real outcomes", () => {
    const att = buildAttestation(args);
    expect(att.entryCount).toBe(3);
    expect(att.chainHead).toMatch(/^[0-9a-f]{64}$/);
    expect(att.calibration.n).toBe(2);
    expect(att.calibration.edgeOverMarket).toBeNull(); // no decision-time price → not fabricated
    expect(att.outcomes.source).toBe("jupiter-predict");
    expect(att.attestationId).toMatch(/^[0-9a-f]{64}$/);
  });

  it("is deterministic (a self-addressing id is a pure function of its inputs)", () => {
    expect(buildAttestation(args).attestationId).toBe(buildAttestation(args).attestationId);
  });

  it("verifies an intact attestation and detects any edit to the evidence", () => {
    const att = buildAttestation(args);
    expect(verifyAttestation(att).ok).toBe(true);
    const tampered = { ...att, calibration: { ...att.calibration, brierSkillScore: 0.9 } }; // inflate the record
    expect(verifyAttestation(tampered).ok).toBe(false);
  });
});
