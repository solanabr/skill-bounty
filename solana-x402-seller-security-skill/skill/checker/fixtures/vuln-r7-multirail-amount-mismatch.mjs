/** FIXTURE (vuln R7) — multi-rail 402 advertises DIFFERENT amounts per rail. */
export function buildPaymentRequired() {
    return {
        x402Version: 2,
        accepts: [
            { network: "eip155:8453", maxAmountRequired: "1000", amount: "1000" },
            // BUG: Solana rail charges a different value (cross-rail drift, I2).
            { network: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp", maxAmountRequired: "100", amount: "100" },
        ],
    };
}
