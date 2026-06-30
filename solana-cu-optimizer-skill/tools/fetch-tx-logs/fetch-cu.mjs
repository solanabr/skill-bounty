import fs from 'fs';

const rpcUrl = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
const txSig = process.argv[2];

if (!txSig) {
  console.error("Usage: node fetch-cu.mjs <tx-signature>");
  console.error("Optionally set SOLANA_RPC_URL environment variable.");
  process.exit(1);
}

async function fetchTx() {
  const body = {
    jsonrpc: "2.0",
    id: 1,
    method: "getTransaction",
    params: [
      txSig,
      { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }
    ]
  };

  try {
    const res = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    
    if (data.error) {
      console.error("RPC Error:", data.error.message);
      process.exit(1);
    }
    
    const meta = data.result?.meta;
    if (!meta) {
      console.error("Transaction not found or has no metadata.");
      process.exit(1);
    }
    
    const logs = meta.logMessages || [];
    console.log(`\nTransaction: ${txSig}`);
    if (meta.err) console.log(`Status: FAILED`);
    else console.log(`Status: SUCCESS`);
    console.log(`Compute Units Consumed: ${meta.computeUnitsConsumed || 'Unknown'}\n`);
    
    console.log("--- CU Logs ---");
    const cuLogs = logs.filter(l => l.toLowerCase().includes("compute"));
    if (cuLogs.length === 0) {
      console.log("No compute unit logs found.");
    } else {
      cuLogs.forEach(l => console.log(l));
    }
    console.log("\n--- Full Logs ---");
    logs.forEach(l => console.log(l));
    
  } catch (err) {
    console.error("Fetch failed:", err.message);
  }
}

fetchTx();
