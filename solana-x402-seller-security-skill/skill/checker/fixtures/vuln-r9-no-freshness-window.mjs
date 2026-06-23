/** FIXTURE (vuln R9) — no validity window: a captured payload stays replayable. */
import express from "express";
const router = express.Router();
const claims = makeClaimStore();

router.get("/api/paid-resource", async (req, res) => {
    const payment = parseXPayment(req.header("X-PAYMENT"));
    const intent = await verifyTypedPayment(payment, requirements);
    if (intent.resourceId !== req.path) return reply402(res); // binding ok
    const claimKey = [intent.payId, intent.resourceId].join(":");
    if (!(await claims.claim(claimKey, 60000))) return rejectReplay(res); // dedup ok
    const verdict = await facilitator.verify(payment, requirements);
    if (!verdict.isValid) return reply402(res);
    const settled = await facilitator.settle(payment, requirements);
    if (!settled.success) return reply402(res);
    res.set("Cache-Control", "no-store, private");
    // BUG: the payment validity window is never checked (M1), so a captured
    // payload stays usable far longer than necessary.
    return grantPaidResponse(res);
});
export default router;
