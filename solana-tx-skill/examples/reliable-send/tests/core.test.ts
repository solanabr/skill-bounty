import { describe, it, expect } from "vitest";
import {
  sizeComputeUnits,
  priorityFeeLamports,
  totalFeeLamports,
  isOverBudgeted,
  MAX_CU_PER_TX,
} from "../src/core/computeBudget.js";
import {
  clampPriorityFee,
  percentileFee,
  stepUpFee,
  selectLevel,
} from "../src/core/feeOracle.js";
import { diagnose } from "../src/core/diagnose.js";

describe("computeBudget.sizeComputeUnits", () => {
  it("adds 10% headroom and ceils", () => {
    expect(sizeComputeUnits(100_000)).toBe(110_000);
    expect(sizeComputeUnits(81_001)).toBe(89_102); // ceil(81001*1.1)
  });
  it("floors trivial / invalid estimates", () => {
    expect(sizeComputeUnits(10)).toBe(1_000);
    expect(sizeComputeUnits(0)).toBe(1_000);
    expect(sizeComputeUnits(-5)).toBe(1_000);
    expect(sizeComputeUnits(NaN)).toBe(1_000);
  });
  it("never exceeds the protocol cap", () => {
    expect(sizeComputeUnits(5_000_000)).toBe(MAX_CU_PER_TX);
    expect(sizeComputeUnits(1_300_000)).toBe(MAX_CU_PER_TX); // 1.43M capped
  });
  it("honors a custom cap and floor", () => {
    expect(sizeComputeUnits(100_000, { cap: 50_000 })).toBe(50_000);
    expect(sizeComputeUnits(100, { floor: 5_000 })).toBe(5_000);
  });
});

describe("computeBudget fee math", () => {
  it("matches the on-chain priority fee formula", () => {
    // 10_000 microLamports/CU * 200_000 CU / 1e6 = 2000 lamports
    expect(priorityFeeLamports(10_000, 200_000)).toBe(2_000);
  });
  it("ceils fractional priority fees", () => {
    expect(priorityFeeLamports(1, 1)).toBe(1); // ceil(1e-6) = 1
  });
  it("totals base + priority per signature", () => {
    expect(totalFeeLamports(10_000, 200_000, 1)).toBe(7_000); // 5000 + 2000
    expect(totalFeeLamports(0, 1_000, 2)).toBe(10_000); // 2 sigs, no priority
  });
  it("flags overbudgeting", () => {
    expect(isOverBudgeted(200_000, 80_000)).toBe(true);
    expect(isOverBudgeted(90_000, 80_000)).toBe(false);
    expect(isOverBudgeted(200_000, 0)).toBe(false);
  });
});

describe("feeOracle.clampPriorityFee", () => {
  it("enforces the mandatory ceiling", () => {
    expect(clampPriorityFee(1_000_000, { ceiling: 50_000 })).toBe(50_000);
  });
  it("enforces the floor and handles bad input", () => {
    expect(clampPriorityFee(0, { ceiling: 100, floor: 5 })).toBe(5);
    expect(clampPriorityFee(-1, { ceiling: 100 })).toBe(1);
    expect(clampPriorityFee(NaN, { ceiling: 100 })).toBe(1);
  });
  it("passes through and ceils mid-range values", () => {
    expect(clampPriorityFee(123.4, { ceiling: 1_000 })).toBe(124);
  });
});

describe("feeOracle.percentileFee", () => {
  it("returns the requested percentile of nonzero fees", () => {
    expect(percentileFee([10, 20, 30, 40], 0.75)).toBe(40);
    expect(percentileFee([10, 20, 30, 40], 0.5)).toBe(30);
  });
  it("ignores zeros and returns minimal bid when no contention", () => {
    expect(percentileFee([0, 0, 0])).toBe(1);
    expect(percentileFee([])).toBe(1);
  });
});

describe("feeOracle.stepUpFee", () => {
  it("raises fee per attempt under the ceiling", () => {
    expect(stepUpFee(1_000, 0, { ceiling: 100_000 })).toBe(1_000);
    expect(stepUpFee(1_000, 1, { ceiling: 100_000 })).toBe(1_500);
    expect(stepUpFee(1_000, 2, { ceiling: 100_000 })).toBe(2_250);
  });
  it("never breaches the ceiling no matter the attempt", () => {
    expect(stepUpFee(1_000, 20, { ceiling: 10_000 })).toBe(10_000);
  });
});

describe("feeOracle.selectLevel", () => {
  it("picks the requested urgency and clamps", () => {
    const levels = { low: 100, medium: 500, high: 2_000, veryHigh: 9_999 };
    expect(selectLevel(levels, "high", { ceiling: 100_000 })).toBe(2_000);
    expect(selectLevel(levels, "veryHigh", { ceiling: 5_000 })).toBe(5_000); // clamped
  });
  it("falls back when the level is missing", () => {
    expect(selectLevel({ medium: 300 }, "veryHigh", { ceiling: 100_000 })).toBe(300);
  });
});

describe("diagnose — decision tree", () => {
  it("classifies blockhash expiry as transient → rebuild", () => {
    const d = diagnose({
      signature: "sig",
      confirmationStatus: null,
      lastValidBlockHeight: 100,
      currentBlockHeight: 130,
    });
    expect(d.category).toBe("transient");
    expect(d.skillRef).toBe("sending-and-confirming.md");
    expect(d.fix).toMatch(/fresh blockhash/i);
  });

  it("classifies a landed-and-failed tx as deterministic and warns on skipped preflight", () => {
    const d = diagnose({
      signature: "sig",
      confirmationStatus: "confirmed",
      onChainErr: { InstructionError: [0, { Custom: 6001 }] },
      preflightSkipped: true,
      simulatedBeforeSend: false,
    });
    expect(d.category).toBe("deterministic");
    expect(d.fix).toMatch(/skipped preflight/i);
  });

  it("classifies a preflight send error as deterministic → stop", () => {
    const d = diagnose({ sendError: "SendTransactionPreflightFailure: custom program error: 0x1771" });
    expect(d.category).toBe("deterministic");
    expect(d.skillRef).toBe("simulation.md");
  });

  it("classifies insufficient funds distinctly", () => {
    const d = diagnose({ sendError: "Attempt to debit an account but found no record; insufficient funds" });
    expect(d.category).toBe("deterministic");
    expect(d.fix).toMatch(/fund the fee payer/i);
  });

  it("classifies compute budget exceeded as config", () => {
    const d = diagnose({ onChainErr: { InstructionError: [1, "ComputeBudgetExceeded"] } });
    expect(d.category).toBe("config");
    expect(d.skillRef).toBe("compute-budget.md");
  });

  it("classifies oversized tx as config → LUT", () => {
    const d = diagnose({ sendError: "encoded transaction too large: 1300 bytes" });
    expect(d.category).toBe("config");
    expect(d.skillRef).toBe("versioned-tx-luts.md");
  });

  it("detects send-once-no-rebroadcast drops", () => {
    const d = diagnose({ signature: "sig", confirmationStatus: null, reSentSameTx: false });
    expect(d.category).toBe("transient");
    expect(d.fix).toMatch(/re-send the same/i);
  });

  it("flags overpayment on an otherwise successful tx", () => {
    const d = diagnose({
      signature: "sig",
      confirmationStatus: "finalized",
      requestedCu: 1_400_000,
      unitsConsumed: 80_000,
    });
    expect(d.category).toBe("config");
    expect(d.fix).toMatch(/tighten the cu limit/i);
  });

  it("classifies transport errors as transient", () => {
    const d = diagnose({ sendError: "fetch failed: ECONNRESET" });
    expect(d.category).toBe("transient");
  });

  it("returns unknown when starved of signals", () => {
    const d = diagnose({});
    expect(d.category).toBe("unknown");
    expect(d.skillRef).toBe("checklist.md");
  });
});
