/** FIXTURE (vuln R10) — idempotency key hashes raw header bytes, not a canonical pay_id. */
import crypto from "node:crypto";

export function replayKey(req) {
    // BUG: two semantically-equal payloads with different JSON whitespace/order
    // hash differently and both look "fresh". Key on a canonical pay_id instead.
    return crypto.createHash("sha256").update(req.header("X-PAYMENT")).digest("hex");
}
