import { describe, expect, it } from "vitest";
import { reduceOpenMarketPrices } from "../src/jupiter.js";

describe("Jupiter Predict price snapshots", () => {
  it("keeps only unresolved open-market prices as decision-time benchmarks", () => {
    const prices = reduceOpenMarketPrices(
      {
        data: [
          {
            eventId: "EVT-1",
            metadata: { title: "Example event" },
            markets: [
              {
                marketId: "OPEN-1",
                status: "open",
                result: null,
                title: "Yes",
                pricing: { buyYesPriceUsd: 420_000 },
              },
              {
                marketId: "CLOSED-1",
                status: "closed",
                result: "yes",
                title: "Settled",
                pricing: { buyYesPriceUsd: 1_000_000 },
              },
              {
                marketId: "DEGENERATE-1",
                status: "open",
                result: null,
                title: "Bad price",
                pricing: { buyYesPriceUsd: 0 },
              },
            ],
          },
        ],
      },
      "2026-06-30T00:00:00.000Z",
    );

    expect(prices).toEqual([
      {
        marketId: "OPEN-1",
        eventId: "EVT-1",
        question: "Example event — Yes",
        capturedAt: "2026-06-30T00:00:00.000Z",
        marketYesPriceUsdMicro: 420_000,
        status: "open",
      },
    ]);
  });
});
