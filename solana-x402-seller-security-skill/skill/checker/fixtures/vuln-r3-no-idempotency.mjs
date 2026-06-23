/** FIXTURE (vuln R3) — no pre-grant idempotency: one payment, many grants. */
import express from "express";
const router = express.Router();

router.get("/api/paid-resource", async (req, res) => {
    const payment = parseXPayment(req.header("X-PAYMENT"));
    const intent = await verifyTypedPayment(payment, requirements);
    if (intent.resourceId !== req.path) return reply402(res); // binding ok
    if (intent.expiresAt <= Date.now()) return reply402(res); // freshness ok
    const verdict = await facilitator.verify(payment, requirements);
    if (!verdict.isValid) return reply402(res);
    const settled = await facilitator.settle(payment, requirements);
    if (!settled.success) return reply402(res);
    res.set("Cache-Control", "no-store, private");
    // BUG: no atomic claim of pay_id before serving — replays each grant again.
    return grantPaidResponse(res);
});
export default router;
