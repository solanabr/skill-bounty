/** FIXTURE (vuln R5) — optimistic grant: resource delivered before settlement. */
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
    res.set("Cache-Control", "no-store, private");
    // BUG: deliver BEFORE settling — a reorg can revert the payment after grant.
    grantPaidResponse(res);
    await facilitator.settle(payment, requirements);
});
export default router;
