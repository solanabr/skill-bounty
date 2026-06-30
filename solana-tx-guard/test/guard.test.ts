import { test } from "node:test";
import assert from "node:assert/strict";
import { ComputeBudgetProgram, PublicKey, SystemProgram } from "@solana/web3.js";
import { guard } from "../src/index.js";
import { key, legacyTx, v0Tx, tokenTransfer, tokenAccountData } from "./helpers.js";

test("end-to-end: SOL transfer over cap is BLOCKed (static only)", async () => {
  const owner = key();
  const to = key();
  const tx = legacyTx(owner, [
    SystemProgram.transfer({ fromPubkey: owner, toPubkey: to, lamports: 5_000_000 }),
  ]);
  const res = await guard(tx, { policy: { ownerPubkey: owner.toBase58(), maxLamportsOut: 1_000_000 } });
  assert.equal(res.verdict, "BLOCK");
  assert.ok(res.findings.find((f) => f.code === "POLICY_CAP_EXCEEDED"));
  assert.equal(res.simulated, false);
});

test("end-to-end: harmless compute-budget-only tx is SAFE", async () => {
  const owner = key();
  const tx = legacyTx(owner, [ComputeBudgetProgram.setComputeUnitLimit({ units: 200_000 })]);
  const res = await guard(tx, { policy: { ownerPubkey: owner.toBase58() } });
  assert.equal(res.verdict, "SAFE");
  assert.equal(res.findings.length, 0);
});

test("end-to-end: simulation surfaces a token outflow the owner did not expect", async () => {
  const owner = key();
  const source = key(); // owner's token account
  const dest = key();
  const mint = key();

  const tx = v0Tx(owner, [tokenTransfer(600n, source, dest, owner)]);

  // Mock RPC: pre 1000 tokens, post 400 tokens => -600 delta.
  const mockConnection = {
    async getMultipleAccountsInfo(addrs: PublicKey[]) {
      return addrs.map((a, i) =>
        i === 0
          ? { lamports: 1_000_000_000, data: Buffer.alloc(0), owner: "11111111111111111111111111111111" }
          : { lamports: 2_039_280, data: tokenAccountData(mint, 1000n), owner: "" },
      );
    },
    async simulateTransaction() {
      return {
        value: {
          err: null,
          logs: ["Program log: ok"],
          unitsConsumed: 1234,
          accounts: [
            { lamports: 1_000_000_000, data: ["", "base64"], owner: "" },
            { lamports: 2_039_280, data: [tokenAccountData(mint, 400n).toString("base64"), "base64"], owner: "" },
          ],
        },
      };
    },
  };

  const res = await guard(tx, {
    policy: { ownerPubkey: owner.toBase58() },
    connection: mockConnection as never,
    ownedTokenAccounts: [source],
  });

  assert.equal(res.simulated, true);
  assert.ok(res.simulation, "expected simulation block");
  assert.equal(res.simulation!.ownerTokenDeltas[mint.toBase58()], -600);
  assert.ok(res.findings.find((f) => f.code === "SIM_TOKEN_OUTFLOW"));
});

test("end-to-end: simulation error is surfaced as a warning", async () => {
  const owner = key();
  const to = key();
  const tx = v0Tx(owner, [SystemProgram.transfer({ fromPubkey: owner, toPubkey: to, lamports: 1 })]);

  const mockConnection = {
    async getMultipleAccountsInfo(addrs: PublicKey[]) {
      return addrs.map(() => null);
    },
    async simulateTransaction() {
      return { value: { err: { InstructionError: [0, "Custom"] }, logs: [], unitsConsumed: 0, accounts: [null, null] } };
    },
  };

  const res = await guard(tx, {
    policy: { ownerPubkey: owner.toBase58() },
    connection: mockConnection as never,
  });
  assert.equal(res.simulated, true);
  assert.ok(res.findings.find((f) => f.code === "SIMULATION_ERROR"));
});
