#!/usr/bin/env node
import { decodePosition, decodeWhirlpool } from "@orca-so/whirlpools-client";
import fs from "node:fs";

function readArg(name) {
  const index = process.argv.indexOf(name);
  if (index === -1 || !process.argv[index + 1]) {
    throw new Error(`missing required ${name}`);
  }
  return process.argv[index + 1];
}

function loadEncodedAccount(path) {
  const fixture = JSON.parse(fs.readFileSync(path, "utf8"));
  return {
    address: fixture.pubkey,
    data: Buffer.from(fixture.value.data[0], "base64"),
    executable: fixture.value.executable,
    lamports: BigInt(fixture.value.lamports),
    programAddress: fixture.value.owner,
    space: BigInt(fixture.value.space),
  };
}

function toStringValue(value) {
  return typeof value === "bigint" ? value.toString() : value;
}

function buildCrosscheck(positionPath, whirlpoolPath) {
  const position = decodePosition(loadEncodedAccount(positionPath));
  const whirlpool = decodeWhirlpool(loadEncodedAccount(whirlpoolPath));

  const linked = position.data.whirlpool === whirlpool.address;
  const currentTick = whirlpool.data.tickCurrentIndex;
  const lowerTick = position.data.tickLowerIndex;
  const upperTick = position.data.tickUpperIndex;

  return {
    proof_type: "orca_official_sdk_crosscheck",
    sdk_package: "@orca-so/whirlpools-client@7.0.0",
    position_account: position.address,
    whirlpool_account: whirlpool.address,
    position_links_to_whirlpool: linked,
    tick_current_index: currentTick,
    tick_lower_index: lowerTick,
    tick_upper_index: upperTick,
    range_status: currentTick < lowerTick ? "below_range" : currentTick >= upperTick ? "above_range" : "in_range",
    distance_to_upper_ticks: upperTick - currentTick,
    position_liquidity: toStringValue(position.data.liquidity),
    pool_liquidity: toStringValue(whirlpool.data.liquidity),
    fee_owed_a: toStringValue(position.data.feeOwedA),
    fee_owed_b: toStringValue(position.data.feeOwedB),
    token_mint_a: whirlpool.data.tokenMintA,
    token_mint_b: whirlpool.data.tokenMintB,
    safety: {
      read_only: true,
      uses_private_keys: false,
      signs_or_submits_transactions: false,
      builds_rebalance_transaction: false,
    },
  };
}

try {
  const proof = buildCrosscheck(readArg("--position-json"), readArg("--whirlpool-json"));
  if (!proof.position_links_to_whirlpool) {
    throw new Error("decoded Position account does not link to supplied Whirlpool account");
  }
  console.log(JSON.stringify(proof, null, 2));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
