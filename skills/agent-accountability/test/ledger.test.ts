import { describe, it, expect } from "vitest";
import { canonicalize } from "../src/canonical.js";
import {
  appendDecision,
  verifyChain,
  headHash,
  computeEntryHash,
  GENESIS_PREV_HASH,
  type Decision,
  type LedgerEntry,
} from "../src/ledger.js";

function decision(overrides: Partial<Decision> = {}): Decision {
  return {
    agentId: "agent-1",
    marketRef: "event-abc",
    question: "Will X happen?",
    side: "yes",
    conviction: 0.7,
    inputs: { signal: 1, source: "model-v2" },
    rationale: "momentum + funding",
    decidedAt: "2026-06-30T00:00:00Z",
    ...overrides,
  };
}

function buildChain(n: number): LedgerEntry[] {
  const chain: LedgerEntry[] = [];
  for (let i = 0; i < n; i++) {
    chain.push(appendDecision(chain, decision({ marketRef: `event-${i}`, conviction: 0.5 + i * 0.05 })));
  }
  return chain;
}

describe("canonical JSON", () => {
  it("is independent of key insertion order", () => {
    const a = canonicalize({ b: 1, a: 2, c: { y: 1, x: 2 } });
    const b = canonicalize({ c: { x: 2, y: 1 }, a: 2, b: 1 });
    expect(a).toBe(b);
  });

  it("preserves array order", () => {
    expect(canonicalize([3, 1, 2])).toBe("[3,1,2]");
  });

  it("rejects non-finite numbers (no silent corruption)", () => {
    expect(() => canonicalize({ x: NaN })).toThrow(/non-finite/);
    expect(() => canonicalize({ x: Infinity })).toThrow(/non-finite/);
  });
});

describe("hash chain", () => {
  it("verifies an intact chain", () => {
    const chain = buildChain(5);
    const res = verifyChain(chain);
    expect(res.ok).toBe(true);
    expect(res.brokenAt).toBeNull();
  });

  it("genesis entry links to the genesis constant", () => {
    const chain = buildChain(1);
    expect(chain[0]!.prevHash).toBe(GENESIS_PREV_HASH);
  });

  it("headHash equals the last entry hash", () => {
    const chain = buildChain(3);
    expect(headHash(chain)).toBe(chain[2]!.hash);
  });

  it("DETECTS tampering with a past entry's content", () => {
    const chain = buildChain(5);
    // Tamper: flip a conviction on entry 2 without recomputing hashes (an attacker editing the log).
    const tampered = chain.map((e) => ({ ...e, decision: { ...e.decision } }));
    tampered[2]!.decision.conviction = 0.99;
    const res = verifyChain(tampered);
    expect(res.ok).toBe(false);
    expect(res.brokenAt).toBe(2);
  });

  it("DETECTS a re-hashed entry whose prevHash no longer matches the chain", () => {
    const chain = buildChain(5);
    // Sophisticated attacker edits entry 2 AND recomputes its hash — but the chain link still breaks,
    // because entry 3's prevHash points at the original entry-2 hash.
    const tampered = chain.map((e) => ({ ...e, decision: { ...e.decision } }));
    tampered[2]!.decision.conviction = 0.99;
    tampered[2]!.hash = computeEntryHash({
      index: tampered[2]!.index,
      prevHash: tampered[2]!.prevHash,
      decision: tampered[2]!.decision,
    });
    const res = verifyChain(tampered);
    expect(res.ok).toBe(false);
    expect(res.brokenAt).toBe(3); // the next entry's prevHash no longer matches
  });

  it("rejects out-of-range conviction at append time", () => {
    expect(() => appendDecision([], decision({ conviction: 1.5 }))).toThrow(/\[0,1\]/);
  });

  it("supports a linked reversal (supersedes) without removing history", () => {
    const chain = buildChain(2);
    const reversal = appendDecision(chain, decision({ side: "no", conviction: 0.6, supersedes: 0 }));
    chain.push(reversal);
    expect(verifyChain(chain).ok).toBe(true);
    expect(chain[2]!.decision.supersedes).toBe(0);
    expect(chain[0]).toBeDefined(); // original retained
  });
});
