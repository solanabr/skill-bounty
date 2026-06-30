/**
 * Jupiter Predict adapter — the ONLY module that talks to the geo-blocked REST API.
 *
 * Verified 2026-06-30 by a LIVE call from a permitted (GB) IP:
 *   base URL  : https://api.jup.ag/prediction/v1   (override with JUP_PREDICT_BASE_URL)
 *   auth      : x-api-key header, OPTIONAL for public reads (JUP_API_KEY); the GET below returned 200 without it
 *   shape     : { data: [ event ], pagination }   — event.metadata.title, event.markets[]
 *   market    : { marketId, status, result, resolveAt, marketResultPubkey, pricing: { buyYesPriceUsd, ... } }
 *   price     : pricing.*Usd fields are micro-USD, 1_000_000 units = $1.00 → impliedProb = price / 1e6
 *   result    : market.result ∈ {null, "yes", "no"}, status ∈ {open, closed, cancelled}
 *   GEO BLOCK : United States and South Korea IPs are refused by this API (we captured from GB).
 *
 * IMPORTANT — what a resolved market's price is NOT: once a market resolves, its `pricing.*Usd` fields
 * collapse to the settlement value (0 or 1_000_000 = the outcome itself), not the decision-time odds.
 * We therefore expose it as `settlementPriceBuyYesUsd` and NEVER feed it to scoring as a decision-time
 * benchmark — doing so would make "the market" a perfect oracle and fabricate the agent's edge. Capturing
 * real decision-time odds requires snapshotting markets while they are still OPEN (roadmap).
 *
 * Nothing here is hardcoded: base URL and key come from the environment with a documented default.
 * The scoring path (calibration.ts) never imports this — fetching and scoring are kept separate so the
 * centerpiece can run globally over a captured fixture with zero network calls.
 */

import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

export interface JupiterConfig {
  baseUrl: string;
  apiKey: string | undefined;
}

export function configFromEnv(env: NodeJS.ProcessEnv = process.env): JupiterConfig {
  return {
    baseUrl: env.JUP_PREDICT_BASE_URL ?? "https://api.jup.ag/prediction/v1",
    apiKey: env.JUP_API_KEY,
  };
}

export class GeoBlockedError extends Error {
  constructor(status: number) {
    super(
      `Jupiter Predict API refused the request (HTTP ${status}). The API blocks United States and ` +
        `South Korea IPs. Run this capture from a permitted region.`,
    );
    this.name = "GeoBlockedError";
  }
}

async function getJson(cfg: JupiterConfig, path: string): Promise<unknown> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (cfg.apiKey) headers["x-api-key"] = cfg.apiKey;
  const res = await fetch(`${cfg.baseUrl}${path}`, { headers });
  if (res.status === 403 || res.status === 451) throw new GeoBlockedError(res.status);
  if (!res.ok) throw new Error(`Jupiter Predict GET ${path} failed: HTTP ${res.status}`);
  return res.json();
}

/** A resolved market reduced to exactly what calibration needs, plus on-chain traceability. */
export interface CapturedMarket {
  marketId: string;
  eventId?: string;
  question?: string;
  /** ISO timestamp the market resolved at (real API field), for traceability. */
  resolveAt?: string;
  /** Solana account holding the on-chain result (real API field `marketResultPubkey`), for traceability. */
  marketResultPubkey?: string;
  /**
   * SETTLEMENT price snapshot (buyYesPriceUsd in micro-USD) read AFTER resolution: 0 or 1_000_000 — i.e.
   * the outcome, NOT the decision-time odds. Kept for traceability only; never use it as a benchmark.
   */
  settlementPriceBuyYesUsd?: number;
  status?: string;
  result: "yes" | "no";
}

/** sha256 of a raw source payload, so a committed fixture is tamper-evident over its inputs. */
export interface RawSource {
  /** Where the raw payload came from: a saved file name or an endpoint path. */
  origin: string;
  /** sha256 of the exact bytes that were reduced. */
  sha256: string;
  /** How many resolved markets this source contributed (before cross-source dedup). */
  resolvedMarkets: number;
}

/** Provenance-stamped capture written to disk, so a committed fixture is auditable, never fabricated. */
export interface ResolutionFixture {
  provenance: {
    source: "jupiter-predict";
    baseUrl: string;
    endpoint: string;
    capturedAt: string;
    note: string;
    /** sha256 of each raw payload reduced into `markets`, anchoring this fixture to real inputs. */
    rawSources: RawSource[];
  };
  markets: CapturedMarket[];
}

/** Decision-time market price captured while the market is still open. */
export interface CapturedMarketPrice {
  marketId: string;
  eventId?: string;
  question?: string;
  capturedAt: string;
  marketYesPriceUsdMicro: number;
  status?: string;
}

/** Provenance-stamped open-price snapshot used for market-relative scoring. */
export interface PriceSnapshotFixture {
  provenance: {
    source: "jupiter-predict";
    baseUrl: string;
    endpoint: string;
    capturedAt: string;
    note: string;
    rawSources: RawSource[];
  };
  prices: CapturedMarketPrice[];
}

function asRecord(v: unknown): Record<string, unknown> {
  return typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {};
}

function str(v: unknown): string | undefined {
  return typeof v === "string" ? v : undefined;
}

/**
 * Pure reduction of one API payload to its resolved markets. No network, no clock — so it runs offline
 * over a saved capture as well as a live response. Tolerant of the live `{ data: [event] }` shape, the
 * documented beta flattening (markets at the top level), and an older top-level `events` key.
 */
export function reduceResolvedMarkets(payload: unknown): CapturedMarket[] {
  const root = asRecord(payload);
  const events = Array.isArray(root.data)
    ? root.data
    : Array.isArray(root.events)
      ? root.events
      : Array.isArray(payload)
        ? (payload as unknown[])
        : [];

  const markets: CapturedMarket[] = [];
  for (const ev of events) {
    const event = asRecord(ev);
    const meta = asRecord(event.metadata);
    const eventId = str(event.eventId) ?? str(meta.eventId);
    const eventTitle = str(meta.title) ?? str(event.title);
    const mkts = Array.isArray(event.markets) ? event.markets : [];
    for (const m of mkts) {
      const market = asRecord(m);
      const result = market.result;
      if (result !== "yes" && result !== "no") continue; // skip unresolved/cancelled
      const marketId = str(market.marketId) ?? String(market.id ?? "");
      if (!marketId) continue;
      const pricing = asRecord(market.pricing);
      const priceRaw = pricing.buyYesPriceUsd ?? market.buyYesPriceUsd;
      const marketTitle = str(market.title);
      const question = eventTitle && marketTitle ? `${eventTitle.trim()} — ${marketTitle}` : (eventTitle ?? marketTitle);
      markets.push({
        marketId,
        eventId,
        question,
        resolveAt: str(market.resolveAt),
        marketResultPubkey: str(market.marketResultPubkey),
        settlementPriceBuyYesUsd: typeof priceRaw === "number" ? priceRaw : priceRaw != null ? Number(priceRaw) : undefined,
        status: str(market.status),
        result,
      });
    }
  }
  return markets;
}

/** Reduce one API payload to decision-time prices from unresolved/open markets only. */
export function reduceOpenMarketPrices(payload: unknown, capturedAt: string): CapturedMarketPrice[] {
  const root = asRecord(payload);
  const events = Array.isArray(root.data)
    ? root.data
    : Array.isArray(root.events)
      ? root.events
      : Array.isArray(payload)
        ? (payload as unknown[])
        : [];

  const prices: CapturedMarketPrice[] = [];
  for (const ev of events) {
    const event = asRecord(ev);
    const meta = asRecord(event.metadata);
    const eventId = str(event.eventId) ?? str(meta.eventId);
    const eventTitle = str(meta.title) ?? str(event.title);
    const mkts = Array.isArray(event.markets) ? event.markets : [];
    for (const m of mkts) {
      const market = asRecord(m);
      const status = str(market.status);
      const result = market.result;
      if (status !== "open" || result !== null) continue;
      const marketId = str(market.marketId) ?? String(market.id ?? "");
      if (!marketId) continue;
      const pricing = asRecord(market.pricing);
      const priceRaw = pricing.buyYesPriceUsd ?? market.buyYesPriceUsd;
      const price = typeof priceRaw === "number" ? priceRaw : priceRaw != null ? Number(priceRaw) : NaN;
      // 0/1e6 are settlement-like, not useful decision-time odds. Keep only tradable-looking prices.
      if (!Number.isFinite(price) || price <= 0 || price >= 1_000_000) continue;
      const marketTitle = str(market.title);
      const question = eventTitle && marketTitle ? `${eventTitle.trim()} — ${marketTitle}` : (eventTitle ?? marketTitle);
      prices.push({
        marketId,
        eventId,
        question,
        capturedAt,
        marketYesPriceUsdMicro: price,
        status,
      });
    }
  }
  return prices;
}

function dedupeByMarketId(lists: CapturedMarket[][]): CapturedMarket[] {
  const byId = new Map<string, CapturedMarket>();
  for (const list of lists) {
    for (const m of list) {
      // First write wins; identical marketIds across captures resolve to the same outcome.
      if (!byId.has(m.marketId)) byId.set(m.marketId, m);
    }
  }
  return [...byId.values()].sort((a, b) => a.marketId.localeCompare(b.marketId));
}

function dedupePricesByMarketId(lists: CapturedMarketPrice[][]): CapturedMarketPrice[] {
  const byId = new Map<string, CapturedMarketPrice>();
  for (const list of lists) {
    for (const p of list) {
      const existing = byId.get(p.marketId);
      // Keep the earliest snapshot for decision-time scoring.
      if (!existing || p.capturedAt < existing.capturedAt) byId.set(p.marketId, p);
    }
  }
  return [...byId.values()].sort((a, b) => a.marketId.localeCompare(b.marketId));
}

function sha256Hex(input: string): string {
  return createHash("sha256").update(input, "utf8").digest("hex");
}

/** Live fetch of resolved markets (geo-restricted). */
export async function fetchResolvedMarkets(cfg: JupiterConfig, endpoint = "/events?status=closed"): Promise<{ markets: CapturedMarket[]; rawText: string }> {
  const payload = await getJson(cfg, endpoint);
  const rawText = JSON.stringify(payload);
  return { markets: reduceResolvedMarkets(payload), rawText };
}

/** Live capture → fixture (must run from a non-US/SK region). */
export async function captureResolutionFixture(outPath: string, cfg = configFromEnv(), endpoint = "/events?status=closed"): Promise<ResolutionFixture> {
  const { markets, rawText } = await fetchResolvedMarkets(cfg, endpoint);
  const fixture: ResolutionFixture = {
    provenance: {
      source: "jupiter-predict",
      baseUrl: cfg.baseUrl,
      endpoint,
      capturedAt: new Date().toISOString(),
      note: "Captured live from a permitted (non-US/SK) region. Outcomes are real Jupiter Predict resolutions.",
      rawSources: [{ origin: `${cfg.baseUrl}${endpoint}`, sha256: sha256Hex(rawText), resolvedMarkets: markets.length }],
    },
    markets,
  };
  await writeFile(outPath, JSON.stringify(fixture, null, 2) + "\n", "utf8");
  return fixture;
}

/** Live capture of decision-time prices from open markets (must run from a non-US/SK region). */
export async function capturePriceSnapshotFixture(outPath: string, cfg = configFromEnv(), endpoint = "/events?status=open"): Promise<PriceSnapshotFixture> {
  const payload = await getJson(cfg, endpoint);
  const rawText = JSON.stringify(payload);
  const capturedAt = new Date().toISOString();
  const prices = reduceOpenMarketPrices(payload, capturedAt);
  const fixture: PriceSnapshotFixture = {
    provenance: {
      source: "jupiter-predict",
      baseUrl: cfg.baseUrl,
      endpoint,
      capturedAt,
      note: "Captured live from open Jupiter Predict markets before resolution. Prices are decision-time benchmarks, not settlement prices.",
      rawSources: [{ origin: `${cfg.baseUrl}${endpoint}`, sha256: sha256Hex(rawText), resolvedMarkets: prices.length }],
    },
    prices,
  };
  await writeFile(outPath, JSON.stringify(fixture, null, 2) + "\n", "utf8");
  return fixture;
}

/**
 * Offline builder: reduce one or more SAVED raw API payloads (e.g. the operator's GB capture) into a
 * real, sha256-anchored resolutions fixture — no network call, so it runs anywhere. This is how a
 * capture taken in a permitted region becomes a committed, auditable fixture without re-fetching.
 */
export async function buildFixtureFromFiles(
  rawFiles: string[],
  outPath: string,
  meta: { baseUrl?: string; endpoint?: string; note?: string } = {},
): Promise<ResolutionFixture> {
  const perFile: CapturedMarket[][] = [];
  const rawSources: RawSource[] = [];
  for (const file of rawFiles) {
    const text = await readFile(file, "utf8");
    const reduced = reduceResolvedMarkets(JSON.parse(text));
    perFile.push(reduced);
    rawSources.push({ origin: file, sha256: sha256Hex(text), resolvedMarkets: reduced.length });
  }
  const markets = dedupeByMarketId(perFile);
  const fixture: ResolutionFixture = {
    provenance: {
      source: "jupiter-predict",
      baseUrl: meta.baseUrl ?? configFromEnv().baseUrl,
      endpoint: meta.endpoint ?? "/events",
      capturedAt: new Date().toISOString(),
      note:
        meta.note ??
        "Reduced from raw Jupiter Predict payloads captured live by the operator from a permitted (GB) " +
          "region. Outcomes are real resolutions; rawSources sha256 anchors this fixture to those bytes.",
      rawSources,
    },
    markets,
  };
  await writeFile(outPath, JSON.stringify(fixture, null, 2) + "\n", "utf8");
  return fixture;
}

/** Offline builder: reduce saved raw OPEN-market payloads into a decision-time price fixture. */
export async function buildPriceSnapshotFromFiles(
  rawFiles: string[],
  outPath: string,
  meta: { baseUrl?: string; endpoint?: string; capturedAt?: string; note?: string } = {},
): Promise<PriceSnapshotFixture> {
  const perFile: CapturedMarketPrice[][] = [];
  const rawSources: RawSource[] = [];
  const capturedAt = meta.capturedAt ?? new Date().toISOString();
  for (const file of rawFiles) {
    const text = await readFile(file, "utf8");
    const reduced = reduceOpenMarketPrices(JSON.parse(text), capturedAt);
    perFile.push(reduced);
    rawSources.push({ origin: file, sha256: sha256Hex(text), resolvedMarkets: reduced.length });
  }
  const prices = dedupePricesByMarketId(perFile);
  const fixture: PriceSnapshotFixture = {
    provenance: {
      source: "jupiter-predict",
      baseUrl: meta.baseUrl ?? configFromEnv().baseUrl,
      endpoint: meta.endpoint ?? "/events?status=open",
      capturedAt,
      note:
        meta.note ??
        "Reduced from raw Jupiter Predict OPEN-market payloads. Prices are only included for markets " +
          "whose source status was open and result was null.",
      rawSources,
    },
    prices,
  };
  await writeFile(outPath, JSON.stringify(fixture, null, 2) + "\n", "utf8");
  return fixture;
}

// CLI:
//   live   : JUP_API_KEY=... npm run capture-market               (from a non-US/SK region)
//   offline: npm run capture-market -- <out> --from <raw...>       (reduce saved GB captures)
//   prices : npm run capture-market -- --prices <out> [--from <raw...>]
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const priceMode = args.includes("--prices");
  const fromIdx = args.indexOf("--from");
  const positional = (fromIdx === -1 ? args : args.slice(0, fromIdx)).filter((a) => !a.startsWith("--"));
  const outPath = positional[0] ?? (priceMode ? "examples/score-a-real-market/fixtures/captured-prices.json" : "examples/score-a-real-market/fixtures/captured-resolutions.json");

  const run = priceMode
    ? fromIdx === -1
      ? capturePriceSnapshotFixture(outPath)
      : buildPriceSnapshotFromFiles(args.slice(fromIdx + 1), outPath)
    : fromIdx === -1
      ? captureResolutionFixture(outPath)
      : buildFixtureFromFiles(args.slice(fromIdx + 1), outPath);

  run
    .then((f) => {
      const count = "markets" in f ? f.markets.length : f.prices.length;
      console.log(`Captured ${count} ${"markets" in f ? "resolved markets" : "open-market prices"} → ${outPath}`);
      console.log(`Provenance: ${f.provenance.capturedAt} via ${f.provenance.baseUrl}${f.provenance.endpoint}`);
      for (const s of f.provenance.rawSources) console.log(`  raw ${s.origin}  sha256=${s.sha256.slice(0, 16)}…  rows=${s.resolvedMarkets}`);
    })
    .catch((err) => {
      console.error(String(err instanceof Error ? err.message : err));
      process.exit(1);
    });
}
