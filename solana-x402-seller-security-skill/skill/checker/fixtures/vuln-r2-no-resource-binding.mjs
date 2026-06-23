/** FIXTURE (vuln R2) — verifies payment but never binds it to the resource. */
import express from "express";
const router = express.Router();
const claims = makeClaimStore();

router.get("/api/paid-a", async (req, res) => {
    const payment = parseXPayment(req.header("X-PAYMENT"));
    if (intent.expiresAt <= Date.now()) return reply402(res); // freshness ok
    const claimKey = [payment.payId, "a"].join(":");
    if (!(await claims.claim(claimKey, 60000))) return rejectReplay(res); // dedup ok
    // BUG: no check that the signed resource_id matches req.path (I3).
    const verdict = await facilitator.verify(payment, requirements);
    if (!verdict.isValid) return reply402(res);
    const settled = await facilitator.settle(payment, requirements);
    if (!settled.success) return reply402(res);
    res.set("Cache-Control", "no-store, private");
    return grantPaidResponse(res);
});
export default router;
