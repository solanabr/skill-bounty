import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzeStatic } from "../src/analyzer.js";
import { applyPolicy } from "../src/policy.js";
import { key, legacyTx, tokenTransfer, tokenApprove, unknownProgramIx } from "./helpers.js";
import { SystemProgram } from "@solana/web3.js";

function findingsFor(tx: Parameters<typeof analyzeStatic>[0], owner: string, policy: Parameters<typeof applyPolicy>[1]) {
  const a = analyzeStatic(tx, owner);
  return applyPolicy(a, policy);
}

test("cap exceeded produces a critical block", () => {
  const owner = key();
  const to = key();
  const tx = legacyTx(owner, [
    SystemProgram.transfer({ fromPubkey: owner, toPubkey: to, lamports: 2_000_000 }),
  ]);
  const findings = findingsFor(tx, owner.toBase58(), { maxLamportsOut: 1_000_000 });
  const f = findings.find((x) => x.code === "POLICY_CAP_EXCEEDED");
  assert.ok(f);
  assert.equal(f!.severity, "critical");
});

test("cap respected produces no cap finding", () => {
  const owner = key();
  const to = key();
  const tx = legacyTx(owner, [
    SystemProgram.transfer({ fromPubkey: owner, toPubkey: to, lamports: 500 }),
  ]);
  const findings = findingsFor(tx, owner.toBase58(), { maxLamportsOut: 1_000_000 });
  assert.ok(!findings.find((x) => x.code === "POLICY_CAP_EXCEEDED"));
});

test("recipient not in allowlist is blocked", () => {
  const owner = key();
  const treasury = key();
  const attacker = key();
  const tx = legacyTx(owner, [
    SystemProgram.transfer({ fromPubkey: owner, toPubkey: attacker, lamports: 1 }),
  ]);
  const findings = findingsFor(tx, owner.toBase58(), { recipientAllowlist: [treasury.toBase58()] });
  const f = findings.find((x) => x.code === "POLICY_RECIPIENT_NOT_ALLOWED");
  assert.ok(f);
  assert.equal(f!.data!.recipient, attacker.toBase58());
});

test("allowlisted recipient passes", () => {
  const owner = key();
  const treasury = key();
  const tx = legacyTx(owner, [
    SystemProgram.transfer({ fromPubkey: owner, toPubkey: treasury, lamports: 1 }),
  ]);
  const findings = findingsFor(tx, owner.toBase58(), { recipientAllowlist: [treasury.toBase58()] });
  assert.ok(!findings.find((x) => x.code === "POLICY_RECIPIENT_NOT_ALLOWED"));
});

test("unverified program blocked by default, allowed when opted in", () => {
  const owner = key();
  const prog = key();
  const tx = legacyTx(owner, [unknownProgramIx(prog, [owner])]);

  const blocked = findingsFor(tx, owner.toBase58(), {});
  assert.ok(blocked.find((x) => x.code === "POLICY_UNVERIFIED_PROGRAM" && x.severity === "critical"));

  const allowedByFlag = findingsFor(tx, owner.toBase58(), { allowUnverifiedPrograms: true });
  assert.ok(!allowedByFlag.find((x) => x.code === "POLICY_UNVERIFIED_PROGRAM"));

  const allowedByList = findingsFor(tx, owner.toBase58(), { programAllowlist: [prog.toBase58()] });
  assert.ok(!allowedByList.find((x) => x.code === "POLICY_UNVERIFIED_PROGRAM"));
});

test("delegation is blocked when blockOnDelegation is on (default)", () => {
  const owner = key();
  const source = key();
  const delegate = key();
  const tx = legacyTx(owner, [tokenApprove(5n, source, delegate, owner)]);
  const findings = findingsFor(tx, owner.toBase58(), {});
  assert.ok(findings.find((x) => x.code === "POLICY_DELEGATION_BLOCKED" && x.severity === "critical"));
});

test("delegation allowed when blockOnDelegation disabled", () => {
  const owner = key();
  const source = key();
  const delegate = key();
  const tx = legacyTx(owner, [tokenApprove(5n, source, delegate, owner)]);
  const findings = findingsFor(tx, owner.toBase58(), { blockOnDelegation: false });
  assert.ok(!findings.find((x) => x.code === "POLICY_DELEGATION_BLOCKED"));
});

test("token transfer to non-allowlisted recipient is blocked", () => {
  const owner = key();
  const source = key();
  const dest = key();
  const treasury = key();
  const tx = legacyTx(owner, [tokenTransfer(10n, source, dest, owner)]);
  const findings = findingsFor(tx, owner.toBase58(), { recipientAllowlist: [treasury.toBase58()] });
  assert.ok(findings.find((x) => x.code === "POLICY_RECIPIENT_NOT_ALLOWED"));
});
