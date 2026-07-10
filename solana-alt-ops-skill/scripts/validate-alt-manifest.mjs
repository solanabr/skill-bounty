#!/usr/bin/env node

import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const BASE58_INDEX = new Map([...BASE58].map((character, index) => [character, index]));
const ALLOWED_CLUSTERS = new Set(['mainnet-beta', 'devnet', 'testnet', 'localnet']);
const TABLE_NAME = /^[a-z][a-z0-9-]{2,63}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function decodeBase58(value) {
  if (typeof value !== 'string' || value.length === 0) return null;
  let numericValue = 0n;
  for (const character of value) {
    const digit = BASE58_INDEX.get(character);
    if (digit === undefined) return null;
    numericValue = numericValue * 58n + BigInt(digit);
  }

  const bytes = [];
  while (numericValue > 0n) {
    bytes.unshift(Number(numericValue & 0xffn));
    numericValue >>= 8n;
  }
  for (const character of value) {
    if (character !== '1') break;
    bytes.unshift(0);
  }
  return Uint8Array.from(bytes);
}

function isPublicKey(value) {
  const decoded = decodeBase58(value);
  return decoded !== null && decoded.length === 32;
}

function addIssue(collection, path, message) {
  collection.push({ path, message });
}

function validateAddressList(value, path, errors, warnings) {
  if (!Array.isArray(value)) {
    addIssue(errors, path, 'must be an array');
    return [];
  }

  const seen = new Set();
  for (const [index, address] of value.entries()) {
    const itemPath = `${path}[${index}]`;
    if (!isPublicKey(address)) addIssue(errors, itemPath, 'must be a 32-byte base58 public key');
    if (seen.has(address)) addIssue(errors, itemPath, `duplicates ${address}`);
    seen.add(address);
  }
  if (value.length === 0) addIssue(warnings, path, 'is empty; confirm that this table is intentionally blank');
  return value;
}

function validateTable(table, index, errors, warnings) {
  const path = `tables[${index}]`;
  if (table === null || typeof table !== 'object' || Array.isArray(table)) {
    addIssue(errors, path, 'must be an object');
    return;
  }

  if (!TABLE_NAME.test(table.name ?? '')) {
    addIssue(errors, `${path}.name`, 'must use lowercase letters, digits, and hyphens (3–64 characters)');
  }
  if (!['mutable', 'frozen'].includes(table.mode)) {
    addIssue(errors, `${path}.mode`, 'must be "mutable" or "frozen"');
  }
  if (typeof table.purpose !== 'string' || table.purpose.trim().length < 12) {
    addIssue(errors, `${path}.purpose`, 'must explain the stable non-signer use case in at least 12 characters');
  }
  if (!ISO_DATE.test(table.reviewedAt ?? '')) {
    addIssue(errors, `${path}.reviewedAt`, 'must be an ISO calendar date (YYYY-MM-DD)');
  }
  if (typeof table.reviewedBy !== 'string' || table.reviewedBy.trim().length < 3) {
    addIssue(errors, `${path}.reviewedBy`, 'must identify the reviewer or review process');
  }
  if (table.address !== undefined && table.address !== null && !isPublicKey(table.address)) {
    addIssue(errors, `${path}.address`, 'must be null or a 32-byte base58 public key');
  }

  const addresses = validateAddressList(table.addresses, `${path}.addresses`, errors, warnings);
  const staticAddresses = validateAddressList(table.staticAddresses, `${path}.staticAddresses`, errors, warnings);
  if (addresses.length > 256) addIssue(errors, `${path}.addresses`, 'exceeds the ALT capacity of 256 addresses');

  const loaded = new Set(addresses);
  for (const [addressIndex, address] of staticAddresses.entries()) {
    if (loaded.has(address)) {
      addIssue(errors, `${path}.staticAddresses[${addressIndex}]`, 'also appears in addresses; keep signers/payer and other required static keys out of the ALT');
    }
  }

  if (table.mode === 'mutable') {
    if (!isPublicKey(table.authority)) {
      addIssue(errors, `${path}.authority`, 'must be a 32-byte base58 public key for a mutable table');
    }
    if (typeof table.changeControl !== 'string' || table.changeControl.trim().length < 3) {
      addIssue(errors, `${path}.changeControl`, 'must name the review or governance control for extensions');
    }
  }

  if (table.mode === 'frozen') {
    if (table.authority !== null) {
      addIssue(errors, `${path}.authority`, 'must be null for a frozen table; freezing removes the on-chain authority');
    }
    if (table.changeControl !== undefined && table.changeControl !== null) {
      addIssue(warnings, `${path}.changeControl`, 'is ignored for a frozen table; record the pre-freeze control in release notes instead');
    }
  }

  if (table.address && loaded.has(table.address)) {
    addIssue(warnings, `${path}.address`, 'also appears in its loaded address set; confirm this is intentionally required');
  }
  if (table.mode === 'mutable' && table.authority && loaded.has(table.authority)) {
    addIssue(warnings, `${path}.authority`, 'also appears in its loaded address set; an authority is commonly a signer and should normally remain static');
  }
}

export function validateManifest(manifest) {
  const errors = [];
  const warnings = [];
  if (manifest === null || typeof manifest !== 'object' || Array.isArray(manifest)) {
    addIssue(errors, 'root', 'must be an object');
    return { errors, warnings, tableCount: 0 };
  }
  if (manifest.schemaVersion !== 1) addIssue(errors, 'schemaVersion', 'must equal 1');
  if (!ALLOWED_CLUSTERS.has(manifest.cluster)) {
    addIssue(errors, 'cluster', `must be one of: ${[...ALLOWED_CLUSTERS].join(', ')}`);
  }
  if (!Array.isArray(manifest.tables) || manifest.tables.length === 0) {
    addIssue(errors, 'tables', 'must contain at least one table');
    return { errors, warnings, tableCount: 0 };
  }

  const names = new Set();
  const deployedAddresses = new Set();
  manifest.tables.forEach((table, index) => {
    validateTable(table, index, errors, warnings);
    if (table && typeof table === 'object') {
      if (names.has(table.name)) addIssue(errors, `tables[${index}].name`, `duplicates table name ${table.name}`);
      names.add(table.name);
      if (table.address) {
        if (deployedAddresses.has(table.address)) addIssue(errors, `tables[${index}].address`, `duplicates deployed table address ${table.address}`);
        deployedAddresses.add(table.address);
      }
    }
  });

  return { errors, warnings, tableCount: manifest.tables.length };
}

function formatIssue(level, issue) {
  return `${level} ${issue.path}: ${issue.message}`;
}

export async function run(argv = process.argv.slice(2)) {
  const strict = argv.includes('--strict');
  const json = argv.includes('--json');
  const paths = argv.filter((argument) => !argument.startsWith('--'));
  if (paths.length !== 1) {
    throw new Error('Usage: node scripts/validate-alt-manifest.mjs [--strict] [--json] <manifest.json>');
  }

  let manifest;
  try {
    manifest = JSON.parse(await readFile(paths[0], 'utf8'));
  } catch (error) {
    throw new Error(`Unable to read valid JSON from ${paths[0]}: ${error.message}`);
  }

  const result = validateManifest(manifest);
  if (json) {
    console.log(JSON.stringify({ ...result, valid: result.errors.length === 0 && (!strict || result.warnings.length === 0) }, null, 2));
  } else {
    for (const issue of result.errors) console.error(formatIssue('ERROR', issue));
    for (const issue of result.warnings) console.error(formatIssue('WARN', issue));
    if (result.errors.length === 0 && (!strict || result.warnings.length === 0)) {
      console.log(`Valid ALT manifest: ${result.tableCount} table(s), ${result.warnings.length} warning(s).`);
    }
  }

  if (result.errors.length > 0 || (strict && result.warnings.length > 0)) process.exitCode = 1;
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  run().catch((error) => {
    console.error(`ERROR: ${error.message}`);
    process.exitCode = 2;
  });
}
