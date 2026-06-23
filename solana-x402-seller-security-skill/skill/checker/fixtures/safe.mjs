/**
 * FIXTURE (safe) — a hardened x402 seller handler.
 * Demonstrates the defenses the checker expects. Should produce VERDICT: GO.
 * Illustrative, not runnable as-is.
 */
import express from "express";

const router = express.Router();
const claims = makeClaimStore(); // atomic SETNX-style store (pay_id:resource_id)

// Multi-rail parity: BOTH rails derive their atomic amount from ONE base.
function buildAccepts(base) {
    const atomic = String(base.maxAmountRequired); // single source of truth
    const baseRail = { ...base, network: "eip155:8453", maxAmountRequired: atomic, amount: atomic };
    const solanaRail = {
        ...base,
        network: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
        maxAmountRequired: atomic, // parity by construction (I2)
        amount: atomic,
        // base58 is CASE-SENSITIVE: never lowercase Solana fields.
        payTo: base.solanaPayTo,
        asset: base.solanaMint,
        extra: { feePayer: base.solanaFeePayer },
    };
    return [baseRail, solanaRail];
}

// EVM-only normalization is gated behind an SVM check (R1-safe).
function normalizeForCdp(req) {
    const svm = String(req.network).startsWith("solana");
    return {
        ...req,
        payTo: svm ? req.payTo : String(req.payTo).toLowerCase(),
        asset: svm ? req.asset : String(req.asset).toLowerCase(),
    };
}

router.get("/api/paid-resource", async (req, res) => {
    const payment = parseXPayment(req.header("X-PAYMENT"));
    const intent = await verifyTypedPayment(payment, requirements);

    // M3: resource binding — signed resource_id MUST match the request path.
    if (intent.resourceId !== req.path) return reply402(res);

    // M1: freshness window.
    if (intent.expiresAt <= Date.now()) return reply402(res);

    // M3: atomic single-use claim of (pay_id, resource_id) BEFORE any grant.
    const claimKey = [intent.payId, intent.resourceId].join(":");
    if (!(await claims.claim(claimKey, /* ttlMs */ 60000))) return rejectReplay(res);

    // I1: verify then SETTLE (CDP settle waits for confirmation) before delivery.
    const verdict = await facilitator.verify(payment, normalizeForCdp(requirements));
    if (!verdict.isValid) return reply402(res);
    const settled = await facilitator.settle(payment, normalizeForCdp(requirements));
    if (!settled.success) return reply402(res);

    // M5: never cache a paid artifact.
    res.set("Cache-Control", "no-store, private");
    return grantPaidResponse(res, intent);
});

export default router;
