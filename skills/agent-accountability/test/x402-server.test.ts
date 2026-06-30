import { describe, it, expect } from "vitest";
import { runGatedCall, x402ConfigFromEnv, buildRouteConfig, type PaymentGate, type X402ServiceConfig } from "../src/x402-server.js";

// STUBS — clearly not the real x402 facilitator/SDK. They let us test our own gating/dispatch logic
// (challenge → verify → compute → settle) without installing the OPTIONAL x402-solana stack, proving the
// core spine and its tests carry no dependency on it. No real payment is implied.
function stubGate(over: Partial<PaymentGate> & { payment?: string | null; valid?: boolean; settled?: boolean } = {}): PaymentGate {
  const requirements = { scheme: "exact", amount: "10000", payTo: "TREASURY" } as never;
  return {
    extractPayment: () => (over.payment === undefined ? null : over.payment),
    createPaymentRequirements: async () => requirements,
    create402Response: (req) => ({ status: 402, body: { x402: true, accepts: [req] } }),
    verifyPayment: async () => ({ isValid: over.valid ?? false }),
    settlePayment: async () => (over.settled ?? false ? { success: true, transaction: "REAL_SIG_FROM_FACILITATOR", network: "solana-devnet", payer: "PAYER" } : { success: false, errorReason: "insufficient funds", transaction: "", network: "solana-devnet" }) as never,
    ...over,
  };
}

// Stub of the x402-solana utils (USDC has 6 decimals) — no optional package needed in tests.
const stubUtils = {
  getDefaultTokenAsset: () => ({ address: "UsdcMint11111111111111111111111111111111111", decimals: 6 }),
  toAtomicUnits: (amount: number, decimals: number) => String(Math.round(amount * 10 ** decimals)),
};

const cfg: X402ServiceConfig = { network: "solana-devnet", treasuryAddress: "TREASURY", facilitatorUrl: "https://fac.example", priceUsdc: 0.01 };
const headers = {};
const url = "http://localhost:8402/score";

describe("x402 gated call", () => {
  it("returns a 402 challenge when no payment is presented", async () => {
    const r = await runGatedCall(stubGate({ payment: null }), stubUtils, cfg, "/score", url, headers, { decisions: [] });
    expect(r.status).toBe(402);
    expect(r.settlement).toBeUndefined();
  });

  it("rejects an invalid payment with 402 and the reason", async () => {
    const r = await runGatedCall(stubGate({ payment: "PAY", valid: false }), stubUtils, cfg, "/score", url, headers, { decisions: [{ side: "yes", conviction: 0.7, result: "yes" }] });
    expect(r.status).toBe(402);
  });

  it("computes and settles on a valid payment, returning the real settlement transaction", async () => {
    const r = await runGatedCall(
      stubGate({ payment: "PAY", valid: true, settled: true }),
      stubUtils,
      cfg,
      "/score",
      url,
      headers,
      { decisions: [{ side: "yes", conviction: 0.7, result: "yes" }] },
    );
    expect(r.status).toBe(200);
    expect(r.settlement?.success).toBe(true);
    expect(r.settlement?.transaction).toBe("REAL_SIG_FROM_FACILITATOR");
    expect((r.body as { n: number }).n).toBe(1); // real scoring ran
  });

  it("does NOT settle (no transaction) when the compute throws on bad input", async () => {
    const r = await runGatedCall(
      stubGate({ payment: "PAY", valid: true, settled: true }),
      stubUtils,
      cfg,
      "/score",
      url,
      headers,
      { decisions: [{ side: "yes", conviction: 5, result: "yes" }] }, // conviction out of [0,1]
    );
    expect(r.status).toBe(400);
    expect(r.settlement).toBeUndefined();
  });

  it("surfaces a failed settlement as 402", async () => {
    const r = await runGatedCall(stubGate({ payment: "PAY", valid: true, settled: false }), stubUtils, cfg, "/verify-chain", url, headers, { chain: [] });
    expect(r.status).toBe(402);
  });

  it("404s an unknown route", async () => {
    const r = await runGatedCall(stubGate({ payment: "PAY", valid: true, settled: true }), stubUtils, cfg, "/nope", url, headers, {});
    expect(r.status).toBe(404);
  });

  it("prices the route in atomic USDC units from config (no hardcoded mint)", () => {
    const route = buildRouteConfig(stubUtils, cfg, "test");
    expect(route.asset.decimals).toBeGreaterThan(0);
    expect(route.asset.address.length).toBeGreaterThan(0);
    expect(route.amount).toBe(String(Math.round(0.01 * 10 ** route.asset.decimals)));
  });

  it("requires a real treasury and facilitator (no defaults)", () => {
    expect(() => x402ConfigFromEnv({ X402_FACILITATOR_URL: "https://fac" } as NodeJS.ProcessEnv)).toThrow(/X402_TREASURY_ADDRESS/);
    expect(() => x402ConfigFromEnv({ X402_TREASURY_ADDRESS: "T" } as NodeJS.ProcessEnv)).toThrow(/X402_FACILITATOR_URL/);
    const ok = x402ConfigFromEnv({ X402_TREASURY_ADDRESS: "T", X402_FACILITATOR_URL: "https://fac" } as NodeJS.ProcessEnv);
    expect(ok.network).toBe("solana-devnet"); // documented default
    expect(ok.priceUsdc).toBe(0.01);
  });
});
