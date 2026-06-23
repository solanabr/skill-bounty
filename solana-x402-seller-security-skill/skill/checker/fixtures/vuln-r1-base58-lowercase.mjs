/** FIXTURE (vuln R1) — Solana base58 address lowercased => lost funds. */
export function normalizeForCdp(req) {
    // BUG: unconditional lowercase corrupts base58 Solana payTo/asset.
    return {
        ...req,
        payTo: String(req.payTo).toLowerCase(),
        asset: String(req.asset).toLowerCase(),
    };
}
