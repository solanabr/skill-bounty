/** FIXTURE (vuln R8) — paid response without no-store: CDN can leak it free. */
import express from "express";
const router = express.Router();
const claims = makeClaimStore();

router.get("/api/paid-resource", async (req, res) => {
    const payment = parseXPayment(req.header("X-PAYMENT"));
    const intent = await verifyTypedPayment(payment, requirements);
    if (intent.resourceId !== req.path) return reply402(res); // binding ok
    if (intent.expiresAt <= Date.now()) return reply402(res); // freshness ok
    const claimKey = [intent.payId, intent.resourceId].join(":");
    if (!(await claims.claim(claimKey, 60000))) return rejectReplay(res); // dedup ok
    const verdict = await facilitator.verify(payment, requirements);
    if (!verdict.isValid) return reply402(res);
    const settled = await facilitator.settle(payment, requirements);
    if (!settled.success) return reply402(res);
    // BUG: paid artifact returned without marking it uncacheable; a shared CDN
    // can replay it to clients that never paid (Attack III).
    return grantPaidResponse(res);
});
export default router;
