/**
 * Read-only MCP server exposing the accountability read path, so a human can ask an assistant
 * "is my agent trustworthy?" live and get an answer grounded in the agent's own ledger and real
 * outcomes. Two tools, both read-only — nothing here signs, sends, or mutates anything:
 *
 *   verify_chain        given a ledger, report whether the hash chain is intact (and where it broke).
 *   score_calibration   given resolved decisions, report Brier / edge-over-market / Sharpe.
 *
 * Run over stdio:  npx tsx src/mcp-server.ts
 * Verified against @modelcontextprotocol/sdk@1.29.0 (registerTool + StdioServerTransport).
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { verifyChain, type LedgerEntry } from "./ledger.js";
import { scoreCalibration, toScoredDecision } from "./calibration.js";

export function buildServer(): McpServer {
  const server = new McpServer({ name: "agent-accountability", version: "0.1.0" });

  server.registerTool(
    "verify_chain",
    {
      description: "Verify a hash-chained decision ledger is intact and tamper-free. Returns ok plus the index where it broke, if any.",
      inputSchema: { chain: z.array(z.any()).describe("Array of ledger entries ({index, prevHash, decision, hash}).") },
    },
    async ({ chain }) => {
      const res = verifyChain(chain as LedgerEntry[]);
      return { content: [{ type: "text", text: JSON.stringify(res) }] };
    },
  );

  server.registerTool(
    "score_calibration",
    {
      description: "Score recorded decisions against real outcomes: Brier, hit rate, reliability, and — only when a decision-time market price is supplied — edge over the market-implied probability and a per-bet Sharpe track record. Omit marketYesPriceUsdMicro when you don't have the pre-resolution price; market-relative metrics then return null rather than a fabricated benchmark. No trade is placed.",
      inputSchema: {
        decisions: z
          .array(
            z.object({
              side: z.enum(["yes", "no"]),
              conviction: z.number().min(0).max(1),
              marketYesPriceUsdMicro: z
                .number()
                .nonnegative()
                .nullish()
                .describe("Decision-time market YES price (micro-USD). Omit/null if no pre-resolution price was captured."),
              result: z.enum(["yes", "no"]),
            }),
          )
          .describe("Resolved decisions: the agent's side+conviction, optionally the market YES price it saw (micro-USD), and the real result."),
      },
    },
    async ({ decisions }) => {
      const scored = decisions.map((d) => toScoredDecision(d));
      const report = scoreCalibration(scored);
      return { content: [{ type: "text", text: JSON.stringify(report, null, 2) }] };
    },
  );

  return server;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const server = buildServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // Stays alive on stdio until the client disconnects.
}
