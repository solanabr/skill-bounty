import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { validateManifest } from '../scripts/validate-alt-manifest.mjs';

async function fixture(name) {
  return JSON.parse(await readFile(new URL(`../fixtures/${name}`, import.meta.url), 'utf8'));
}

test('accepts the reviewed valid fixture without warnings', async () => {
  const result = validateManifest(await fixture('valid-manifest.json'));
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, []);
  assert.equal(result.tableCount, 1);
});

test('rejects malformed keys, duplicate addresses, and an unsafe frozen authority', async () => {
  const result = validateManifest(await fixture('invalid-manifest.json'));
  assert.ok(result.errors.some(({ path }) => path === 'tables[0].authority'));
  assert.ok(result.errors.some(({ path }) => path === 'tables[0].addresses[0]'));
  assert.ok(result.errors.some(({ path }) => path === 'tables[0].addresses[1]'));
  assert.ok(result.errors.length >= 6);
});

test('rejects loaded addresses duplicated in the static/signer set', async () => {
  const manifest = await fixture('valid-manifest.json');
  manifest.tables[0].staticAddresses.push(manifest.tables[0].addresses[0]);
  const result = validateManifest(manifest);
  assert.ok(result.errors.some(({ message }) => message.includes('keep signers/payer')));
});

test('rejects tables over the on-chain address capacity', async () => {
  const manifest = await fixture('valid-manifest.json');
  manifest.tables[0].addresses = Array.from({ length: 257 }, () => '11111111111111111111111111111111');
  const result = validateManifest(manifest);
  assert.ok(result.errors.some(({ message }) => message.includes('exceeds the ALT capacity of 256')));
});
