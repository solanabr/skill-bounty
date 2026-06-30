/**
 * x402 pay-per-verify — charge a micro-USDC fee to run the read path (verify a ledger / score an agent)
 * over HTTP, settling on Solana via the x402 protocol.
 *
 * OPTIONAL INTEGRATION. The core spine (ledger / scoring / MCP) does NOT depend on this. The Solana x402
 * stack (`x402-solana`, `@solana/web3.js`, `@solana/spl-token`) is NOT installed by default and is
 * loaded LAZILY here via dynamic import, so:
 *   - someone running only the spine never pulls a second Solana SDK;
 *   - this module type-checks and is importable without the x402 packages present (types below are local);
 *   - running the server without them throws one clear "install" error instead of a cryptic resolve fail.
 *
 * Verified 2026-06-30 against `x402-solana@2.0.4` (published 2026-02-16):
 *   server API : X402PaymentHandler { extractPayment, createPaymentRequirements, create402Response,
 *                verifyPayment, settlePayment } — node_modules/x402-solana/dist/server/index.d.ts
 *   header     : v2 uses `PAYMENT-SIGNATURE` (handled inside extractPayment).
 *   helpers    : getDefaultTokenAsset(network) → USDC mint/decimals; toAtomicUnits(amount, decimals).
 *   networks   : "solana" | "solana-devnet".
 *
 * Honesty:
 *  - The COMPUTE is the same pure read path as the MCP/CLI — nothing here signs an agent decision.
 *  - A real 402 challenge AND settlement require a reachable facilitator (`X402_FACILITATOR_URL`) and a
 *    real treasury (`X402_TREASURY_ADDRESS`). No facilitator response, payer, or settlement `transaction`
 *    is ever fabricated — a settlement signature appears only when a real on-chain payment settled.
 *  - Nothing is hardcoded: network, treasury, facilitator, price, RPC, and API keys are env/config.
 */

import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { verifyChain, type LedgerEntry } from "./ledger.js";
import { scoreCalibration, toScoredDecision } from "./calibration.js";

export type SolanaNetworkSimple = "solana" | "solana-devnet";

// Local, structural mirrors of the x402-solana shapes we use (verified against its .d.ts). Declaring them
// here keeps this module — and the whole project — type-checkable WITHOUT the optional packages installed.
export interface TokenAsset {
  address: string;
  decimals: number;
}
export interface RouteConfig {
  amount: string;
  asset: TokenAsset;
  description?: string;
  mimeType?: string;
  maxTimeoutSeconds?: number;
}
export type PaymentRequirements = Record<string, unknown>;
export interface VerifyResponse {
  isValid: boolean;
  invalidReason?: string;
}
export interface SettleResponse {
  success: boolean;
  errorReason?: string;
  transaction: string;
  payer?: string;
}

export interface X402ServiceConfig {
  network: SolanaNetworkSimple;
  /** Real wallet that receives the fee. Required — never defaulted. */
  treasuryAddress: string;
  /** Facilitator service that verifies/settles payments. Required — never defaulted. */
  facilitatorUrl: string;
  apiKeyId?: string;
  apiKeySecret?: string;
  rpcUrl?: string;
  /** Per-call price in human-readable USDC (converted to atomic units against the token's decimals). */
  priceUsdc: number;
}

/** The subset of X402PaymentHandler the gate uses — narrowed so tests can inject a stub. */
export interface PaymentGate {
  extractPayment(headers: Record<string, string | string[] | undefined>): string | null;
  createPaymentRequirements(route: RouteConfig, resourceUrl: string): Promise<PaymentRequirements>;
  create402Response(requirements: PaymentRequirements, resourceUrl: string): { status: 402; body: unknown };
  verifyPayment(header: string, requirements: PaymentRequirements): Promise<VerifyResponse>;
  settlePayment(header: string, requirements: PaymentRequirements): Promise<SettleResponse>;
}

/** Helpers the route config needs from the optional package. */
interface X402Utils {
  getDefaultTokenAsset(network: string): TokenAsset;
  toAtomicUnits(amount: number, decimals: number): string;
}

const INSTALL_HINT =
  "x402 integration is optional and not installed by default. Install it to run the pay-per-verify server:\n" +
  "  npm install x402-solana @solana/web3.js @solana/spl-token";

/**
 * Lazily load the optional x402-solana modules, with a clear error if they were omitted. The specifiers
 * are held in variables on purpose: a non-literal `import()` makes TypeScript treat the result as `any`
 * and skip module resolution, so the whole project still type-checks when the optional packages are not
 * installed (`npm install --omit=optional`). We rely on the verified local structural types above instead.
 */
async function loadX402(): Promise<{ X402PaymentHandler: new (cfg: unknown) => PaymentGate; utils: X402Utils }> {
  const serverSpec = "x402-solana/server";
  const utilsSpec = "x402-solana/utils";
  try {
    const server = (await import(serverSpec)) as { X402PaymentHandler: new (cfg: unknown) => PaymentGate };
    const utils = (await import(utilsSpec)) as X402Utils;
    return { X402PaymentHandler: server.X402PaymentHandler, utils };
  } catch (err) {
    const e = new Error(INSTALL_HINT);
    e.cause = err;
    throw e;
  }
}

function reqEnv(env: NodeJS.ProcessEnv, key: string): string {
  const v = env[key];
  if (!v) throw new Error(`x402: ${key} is required (no default — it is a real wallet/service). Set it in the environment.`);
  return v;
}

export function x402ConfigFromEnv(env: NodeJS.ProcessEnv = process.env): X402ServiceConfig {
  const network = (env.X402_NETWORK ?? "solana-devnet") as SolanaNetworkSimple;
  if (network !== "solana" && network !== "solana-devnet") {
    throw new Error(`x402: X402_NETWORK must be "solana" or "solana-devnet", got "${network}"`);
  }
  const priceUsdc = env.X402_PRICE_USDC ? Number(env.X402_PRICE_USDC) : 0.01;
  if (!Number.isFinite(priceUsdc) || priceUsdc <= 0) throw new Error(`x402: X402_PRICE_USDC must be a positive number`);
  return {
    network,
    treasuryAddress: reqEnv(env, "X402_TREASURY_ADDRESS"),
    facilitatorUrl: reqEnv(env, "X402_FACILITATOR_URL"),
    apiKeyId: env.X402_API_KEY_ID,
    apiKeySecret: env.X402_API_KEY_SECRET,
    rpcUrl: env.X402_RPC_URL,
    priceUsdc,
  };
}

/** Build the route config (price in atomic units of USDC for the network). `utils` from the optional pkg. */
export function buildRouteConfig(utils: X402Utils, cfg: X402ServiceConfig, description: string): RouteConfig {
  const asset = utils.getDefaultTokenAsset(cfg.network); // USDC mint + decimals — not hardcoded
  return {
    amount: utils.toAtomicUnits(cfg.priceUsdc, asset.decimals),
    asset,
    description,
    mimeType: "application/json",
    maxTimeoutSeconds: 120,
  };
}

/** The two read computations this service sells, by route path. Pure — no network, no signing. */
const COMPUTE: Record<string, { description: string; run: (body: unknown) => unknown }> = {
  "/verify-chain": {
    description: "Verify a hash-chained decision ledger is intact",
    run: (body) => verifyChain(((body as { chain?: unknown }).chain ?? []) as LedgerEntry[]),
  },
  "/score": {
    description: "Score recorded decisions against real outcomes (Brier / hit rate / reliability; market metrics when priced)",
    run: (body) => {
      const decisions = ((body as { decisions?: unknown }).decisions ?? []) as Parameters<typeof toScoredDecision>[0][];
      return scoreCalibration(decisions.map((d) => toScoredDecision(d)));
    },
  },
};

export interface GateResult {
  status: number;
  body: unknown;
  /** Settlement metadata when a real payment settled (never fabricated). */
  settlement?: { success: boolean; transaction: string; payer?: string };
}

/**
 * Run one gated call: require payment → verify → compute → settle. Pure of HTTP framework so it can be
 * unit-tested with a stub gate + stub utils. Returns the status + JSON body the HTTP layer should send.
 */
export async function runGatedCall(
  gate: PaymentGate,
  utils: X402Utils,
  cfg: X402ServiceConfig,
  path: string,
  resourceUrl: string,
  headers: Record<string, string | string[] | undefined>,
  body: unknown,
): Promise<GateResult> {
  const route = COMPUTE[path];
  if (!route) return { status: 404, body: { error: `unknown route ${path}`, routes: Object.keys(COMPUTE) } };

  const requirements = await gate.createPaymentRequirements(buildRouteConfig(utils, cfg, route.description), resourceUrl);
  const paymentHeader = gate.extractPayment(headers);
  if (!paymentHeader) {
    const { status, body: challenge } = gate.create402Response(requirements, resourceUrl);
    return { status, body: challenge };
  }

  const verify = await gate.verifyPayment(paymentHeader, requirements);
  if (!verify.isValid) {
    const { body: challenge } = gate.create402Response(requirements, resourceUrl);
    return { status: 402, body: { ...(challenge as object), error: verify.invalidReason ?? "payment invalid" } };
  }

  // Payment valid → run the read computation, THEN settle. Compute errors surface before settling.
  let result: unknown;
  try {
    result = route.run(body);
  } catch (err) {
    return { status: 400, body: { error: err instanceof Error ? err.message : String(err) } };
  }

  const settle = await gate.settlePayment(paymentHeader, requirements);
  if (!settle.success) {
    return { status: 402, body: { error: settle.errorReason ?? "settlement failed" } };
  }
  return {
    status: 200,
    body: result,
    settlement: { success: true, transaction: settle.transaction, payer: settle.payer },
  };
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  return raw ? JSON.parse(raw) : {};
}

/**
 * Create the HTTP server. Lazily loads the optional x402 stack on the first paid request, so importing or
 * starting this module never requires the optional packages until a payment-gated route is actually hit.
 * Pass `deps` to inject a stub gate + utils in tests.
 */
export function createX402Server(cfg: X402ServiceConfig, deps?: { gate: PaymentGate; utils: X402Utils }) {
  let loaded: Promise<{ gate: PaymentGate; utils: X402Utils }> | undefined;
  const getDeps = (): Promise<{ gate: PaymentGate; utils: X402Utils }> => {
    if (deps) return Promise.resolve(deps);
    if (!loaded) {
      loaded = loadX402().then(({ X402PaymentHandler, utils }) => ({
        gate: new X402PaymentHandler({
          network: cfg.network,
          treasuryAddress: cfg.treasuryAddress,
          facilitatorUrl: cfg.facilitatorUrl,
          apiKeyId: cfg.apiKeyId,
          apiKeySecret: cfg.apiKeySecret,
          rpcUrl: cfg.rpcUrl,
        }),
        utils,
      }));
    }
    return loaded;
  };

  return createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const send = (status: number, obj: unknown) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(obj, null, 2));
    };
    try {
      const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
      if (req.method === "GET" && url.pathname === "/healthz") {
        return send(200, { ok: true, network: cfg.network, priceUsdc: cfg.priceUsdc, routes: Object.keys(COMPUTE) });
      }
      if (req.method !== "POST") return send(405, { error: "use POST (or GET /healthz)" });

      const body = await readJson(req);
      const { gate, utils } = await getDeps();
      const r = await runGatedCall(gate, utils, cfg, url.pathname, url.href, req.headers, body);
      send(r.status, r.settlement ? { settlement: r.settlement, result: r.body } : r.body);
    } catch (err) {
      send(err instanceof Error && err.message === INSTALL_HINT ? 501 : 400, { error: err instanceof Error ? err.message : String(err) });
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const cfg = x402ConfigFromEnv();
  const port = Number(process.env.PORT ?? 8402);
  // Fail fast with the install hint if the optional stack is missing, before binding the port.
  loadX402().then(
    () => {
      createX402Server(cfg).listen(port, () => {
        console.log(`x402 pay-per-verify on :${port}  network=${cfg.network}  price=${cfg.priceUsdc} USDC`);
        console.log(`  treasury=${cfg.treasuryAddress}  facilitator=${cfg.facilitatorUrl}`);
        console.log(`  POST /verify-chain  POST /score  (GET /healthz is free)`);
      });
    },
    (err) => {
      console.error(String(err instanceof Error ? err.message : err));
      process.exit(1);
    },
  );
}
