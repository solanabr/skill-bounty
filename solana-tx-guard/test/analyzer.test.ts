import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzeStatic, normalize } from "../src/analyzer.js";
import {
  key,
  legacyTx,
  v0Tx,
  tokenTransfer,
  tokenApprove,
  tokenSetAuthority,
  tokenCloseAccount,
  unknownProgramIx,
} from "./helpers.js";
import { SystemProgram } from "@solana/web3.js";

test("decodes a native SOL transfer and sums outflow", () => {
  const owner = key();
  const to = key();
  const tx = legacyTx(owner, [
    SystemProgram.transfer({ fromPubkey: owner, toPubkey: to, lamports: 1_500_000 }),
  ]);
  const a = analyzeStatic(tx, owner.toBase58());
  const f = a.findings.find((x) => x.code === "SOL_TRANSFER");
  assert.ok(f, "expected SOL_TRANSFER finding");
  assert.equal(f!.data!.lamports, 1_500_000);
  assert.equal(a.staticLamportsOut, 1_500_000);
});

test("does not count outflow from a non-owner source", () => {
  const owner = key();
  const stranger = key();
  const to = key();
  const tx = legacyTx(owner, [
    SystemProgram.transfer({ fromPubkey: stranger, toPubkey: to, lamports: 999 }),
  ]);
  const a = analyzeStatic(tx, owner.toBase58());
  assert.equal(a.staticLamportsOut, 0, "stranger's transfer should not count as owner outflow");
});

test("flags an unverified program", () => {
  const owner = key();
  const prog = key();
  const tx = legacyTx(owner, [unknownProgramIx(prog, [owner])]);
  const a = analyzeStatic(tx, owner.toBase58());
  const f = a.findings.find((x) => x.code === "UNKNOWN_PROGRAM");
  assert.ok(f, "expected UNKNOWN_PROGRAM finding");
  assert.equal(f!.data!.programId, prog.toBase58());
});

test("decodes an SPL token transfer", () => {
  const owner = key();
  const source = key();
  const dest = key();
  const tx = legacyTx(owner, [tokenTransfer(42_000n, source, dest, owner)]);
  const a = analyzeStatic(tx, owner.toBase58());
  const f = a.findings.find((x) => x.code === "TOKEN_TRANSFER");
  assert.ok(f, "expected TOKEN_TRANSFER finding");
  assert.equal(f!.data!.amount, "42000");
  assert.equal(f!.data!.target, dest.toBase58());
});

test("treats token Approve to owner as critical delegation", () => {
  const owner = key();
  const source = key();
  const delegate = key();
  const tx = legacyTx(owner, [tokenApprove(1n, source, delegate, owner)]);
  const a = analyzeStatic(tx, owner.toBase58());
  const f = a.findings.find((x) => x.code === "TOKEN_DELEGATION");
  assert.ok(f, "expected TOKEN_DELEGATION finding");
  assert.equal(f!.severity, "critical");
  assert.equal(f!.data!.delegate, delegate.toBase58());
});

test("flags SetAuthority and CloseAccount", () => {
  const owner = key();
  const account = key();
  const dest = key();
  const tx = legacyTx(owner, [
    tokenSetAuthority(account, owner),
    tokenCloseAccount(account, dest, owner),
  ]);
  const a = analyzeStatic(tx, owner.toBase58());
  assert.ok(a.findings.find((x) => x.code === "AUTHORITY_CHANGE" && x.severity === "critical"));
  assert.ok(a.findings.find((x) => x.code === "ACCOUNT_CLOSE" && x.severity === "critical"));
});

test("normalizes a v0 VersionedTransaction identically", () => {
  const owner = key();
  const to = key();
  const tx = v0Tx(owner, [
    SystemProgram.transfer({ fromPubkey: owner, toPubkey: to, lamports: 7 }),
  ]);
  const { instructions, usesLookupTables } = normalize(tx);
  assert.equal(usesLookupTables, false);
  assert.ok(instructions.length >= 1);
  const a = analyzeStatic(tx, owner.toBase58());
  assert.ok(a.findings.find((x) => x.code === "SOL_TRANSFER"));
});

test("without an owner hint, outflows are still counted conservatively", () => {
  const someone = key();
  const to = key();
  const tx = legacyTx(someone, [
    SystemProgram.transfer({ fromPubkey: someone, toPubkey: to, lamports: 5 }),
  ]);
  const a = analyzeStatic(tx); // no owner
  assert.equal(a.staticLamportsOut, 5);
});
