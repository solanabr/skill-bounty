# Read-Only RPC Intake

Use this reference when the user asks for current on-chain context or provides account addresses, token-account addresses, pool addresses, position addresses, or an RPC endpoint.

This skill may use Solana JSON-RPC for lightweight read-only freshness and account checks. It must not become a transaction executor, private-key handler, or automated rebalancer.

## Endpoint Selection

Default to public Solana RPC only for lightweight checks:

| Cluster | Public endpoint |
| --- | --- |
| Mainnet | `https://api.mainnet.solana.com` |
| Mainnet legacy/compat | `https://api.mainnet-beta.solana.com` |
| Devnet | `https://api.devnet.solana.com` |
| Testnet | `https://api.testnet.solana.com` |

If the user provides `SOLANA_RPC_URL`, a Helius/QuickNode/Triton/Alchemy/private endpoint, or an API-key endpoint, use that endpoint instead.

Rules:

- Prefer the user's endpoint for repeated checks, large wallets, production workflows, or API-key access.
- Public endpoints are rate-limited and not intended for production applications.
- Do not print full API-key URLs back to the user. Redact secrets in memos.
- If the RPC returns `429`, slow down and ask for a private/dedicated endpoint.
- If the RPC returns `403`, stop and ask the user for another endpoint.
- Treat RPC data as an observation at a slot and commitment, not as a future guarantee.

Shell convention:

```bash
RPC_URL="${SOLANA_RPC_URL:-https://api.mainnet.solana.com}"
```

Preferred helper:

```bash
python3 skill/scripts/rpc_snapshot.py \
  --account <KNOWN_POSITION_OR_POOL_ACCOUNT> \
  --token-account <KNOWN_SPL_TOKEN_ACCOUNT>
```

The helper performs `getSlot`, bounded `getMultipleAccounts`, optional `getTokenAccountBalance`, redacts API-key endpoints in output, and emits a JSON envelope for the memo.

For a known Orca Whirlpools Position account, prefer the live review helper:

```bash
python3 skill/scripts/orca_live_position_review.py \
  --position-account <ORCA_POSITION_ACCOUNT> \
  --format markdown
```

If the user starts with a wallet instead of a Position account, use the wallet discovery helper. Prefer `--position-mint` when the wallet/protocol UI shows the position NFT mint; this keeps public-RPC load low.

```bash
python3 skill/scripts/orca_wallet_position_discovery.py \
  --wallet <OWNER_WALLET> \
  --position-mint <POSITION_NFT_MINT> \
  --review-first \
  --format markdown
```

That helper uses `getTokenAccountsByOwner`, a mint-filtered `getProgramAccounts` lookup against Orca Whirlpools Position accounts, then the same `getAccountInfo` review path. It is bounded by `--max-candidates` and `--max-positions`.

## Allowed Methods

Use only read-only methods for this skill:

- `getSlot`: check the node's current slot for freshness.
- `getAccountInfo`: check account existence, owner, executable flag, lamports, data size, and context slot.
- `getMultipleAccounts`: check a small known set of accounts in one call.
- `getTokenAccountBalance`: check a known SPL token account balance.
- `getTokenAccountsByOwner`: use only when the user provides the owner and expects wallet inventory; avoid broad scans on public RPC.
- `getProgramAccounts`: use only with narrow filters. For Orca Position discovery, require `dataSize: 216` and `memcmp offset: 40` for the candidate `position_mint`.

Do not use these methods from this skill:

- `sendTransaction`;
- signing methods; do not sign transactions from this skill;
- private-key or signing flows;
- automated transaction simulation that implies execution readiness;
- broad unfiltered `getProgramAccounts` scans on public RPC;
- high-frequency polling through public endpoints.

## Freshness Procedure

1. Select endpoint:
   - user-provided `SOLANA_RPC_URL` if present;
   - otherwise public mainnet/devnet/testnet endpoint matching the user's context.
2. Run `getSlot` first and record:
   - endpoint label, not full secret URL;
   - commitment;
   - slot;
   - wall-clock time of the fetch if available.
3. Fetch only the specific accounts or token accounts the user provided.
4. Summarize what was observed and what remains undecoded.
5. If exact range, fee-growth, tick, bin, or position inventory requires protocol-specific decoding, say so and request decoded data or trusted SDK output.
   - For Orca Whirlpools Position accounts, if the user provides base64 account data from `getAccountInfo`/`getMultipleAccounts`, run `skill/scripts/orca_position_decode.py`.
   - If the user provides a wallet and Orca position NFT mint, run `skill/scripts/orca_wallet_position_discovery.py --wallet <OWNER_WALLET> --position-mint <POSITION_NFT_MINT> --review-first --format markdown`.
   - If the user provides an Orca Whirlpools Position account address and permits a current read-only RPC check, run `skill/scripts/orca_live_position_review.py`.
   - If the linked Orca Whirlpool account data is also available, run `skill/scripts/orca_whirlpool_decode.py` and `skill/scripts/orca_real_account_proof.py` to verify the relationship and range status.
   - Do not apply the Orca decoder to Raydium or Meteora accounts.
6. Feed the fresh observations into `input-schema.md`, `rebalance-rubric.md`, and the relevant protocol reference.
7. Produce a memo, not a transaction.

## Orca Position Account Decode

Use this only for Orca Whirlpools Position account data. The decoder validates the Anchor account discriminator and the 216-byte Orca Position account length from the Orca Whirlpools program source.

Fixture smoke test:

```bash
python3 skill/scripts/orca_position_decode.py \
  --input-json skill/examples/fixtures/orca-position-account.json \
  --format summary
```

Live-account workflow:

1. If the user provides a Position account address and wants current context, run:

```bash
python3 skill/scripts/orca_live_position_review.py \
  --position-account <ORCA_POSITION_ACCOUNT> \
  --format markdown
```

2. If only saved base64 data is available, save only the public account response or base64 data.
3. Run:

```bash
python3 skill/scripts/orca_position_decode.py --input-json account-response.json
```

Decoded fields include whirlpool, position mint, liquidity, tick lower/upper indexes, fee-growth checkpoints, fee owed, and reward-info counters. A decoded Position account still does not prove current pool price, token inventory, or a safe rebalance size by itself.

## Orca Wallet Discovery

Use this when the user says "check my Orca LP wallet" or provides a wallet plus a position NFT mint. The helper intentionally separates inventory from execution:

```bash
python3 skill/scripts/orca_wallet_position_discovery.py \
  --wallet <OWNER_WALLET> \
  --position-mint <POSITION_NFT_MINT> \
  --review-first \
  --format markdown
```

Deterministic replay without network access:

```bash
python3 skill/scripts/orca_wallet_position_discovery.py \
  --input-json skill/examples/fixtures/orca-wallet-position-discovery.json \
  --review-first \
  --format markdown
```

Full wallet scan mode is available, but keep it bounded:

```bash
python3 skill/scripts/orca_wallet_position_discovery.py \
  --wallet <OWNER_WALLET> \
  --max-candidates 25 \
  --max-positions 10 \
  --format markdown
```

If public RPC returns `429`, rerun with a dedicated `SOLANA_RPC_URL` instead of broadening the scan.

## Real Orca Account Proof

Use `REAL_ACCOUNT_PROOF.md` when you need a complete example of saved real mainnet account data flowing through the read-only proof path.

```bash
python3 skill/scripts/orca_real_account_proof.py \
  --position-json skill/examples/fixtures/orca-mainnet-position-account.json \
  --whirlpool-json skill/examples/fixtures/orca-mainnet-whirlpool-account.json \
  --format markdown
```

This proof verifies that the decoded Position account links to the supplied Whirlpool account and that the current Whirlpool tick is one tick below the position's upper boundary. It is still read-only and does not build or submit a transaction.

## `getSlot` Freshness Check

```bash
RPC_URL="${SOLANA_RPC_URL:-https://api.mainnet.solana.com}"

curl "$RPC_URL" -s -X POST \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "getSlot",
    "params": [
      {
        "commitment": "finalized"
      }
    ]
  }'
```

Use the result as the freshness anchor for the memo.

## `getAccountInfo` Account Check

```bash
RPC_URL="${SOLANA_RPC_URL:-https://api.mainnet.solana.com}"
ACCOUNT="REPLACE_WITH_ACCOUNT_ADDRESS"

curl "$RPC_URL" -s -X POST \
  -H "Content-Type: application/json" \
  -d "{
    \"jsonrpc\": \"2.0\",
    \"id\": 1,
    \"method\": \"getAccountInfo\",
    \"params\": [
      \"$ACCOUNT\",
      {
        \"encoding\": \"base64\",
        \"commitment\": \"finalized\"
      }
    ]
  }"
```

Use this to verify:

- account exists or returned `null`;
- owner program id;
- executable flag;
- lamports;
- space or base64 data length;
- context slot.

Do not claim a CLMM/DLMM position state is decoded from this alone.

## `getMultipleAccounts` Small Batch Check

```bash
RPC_URL="${SOLANA_RPC_URL:-https://api.mainnet.solana.com}"

curl "$RPC_URL" -s -X POST \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "getMultipleAccounts",
    "params": [
      [
        "REPLACE_WITH_ACCOUNT_1",
        "REPLACE_WITH_ACCOUNT_2"
      ],
      {
        "encoding": "base64",
        "commitment": "finalized"
      }
    ]
  }'
```

Use this when the user gives a known set of related accounts. Keep the request small, especially on public RPC.

## `getTokenAccountBalance` Balance Check

```bash
RPC_URL="${SOLANA_RPC_URL:-https://api.mainnet.solana.com}"
TOKEN_ACCOUNT="REPLACE_WITH_TOKEN_ACCOUNT_ADDRESS"

curl "$RPC_URL" -s -X POST \
  -H "Content-Type: application/json" \
  -d "{
    \"jsonrpc\": \"2.0\",
    \"id\": 1,
    \"method\": \"getTokenAccountBalance\",
    \"params\": [
      \"$TOKEN_ACCOUNT\",
      {
        \"commitment\": \"finalized\"
      }
    ]
  }"
```

Use this only for a known SPL token account. If the user provides a wallet owner and wants all token accounts, use `getTokenAccountsByOwner` cautiously or ask them to provide the token accounts from their wallet/protocol UI.

## Error Handling

| Symptom | Agent response |
| --- | --- |
| `429` rate limit | Stop retrying aggressively; ask for `SOLANA_RPC_URL` from a dedicated provider. |
| `403` blocked | Ask for another endpoint; do not route around restrictions. |
| `null` account | State the account was not found at the selected commitment and ask the user to verify cluster/address. |
| Owner mismatch | Flag it before using the account as a position, pool, or token account input. |
| Missing decoded position fields | Ask for protocol SDK output, UI export, or explicit current range/bin/tick/inventory inputs. |

## Memo Language

Use wording like:

```text
I checked the provided accounts through read-only Solana JSON-RPC at finalized commitment. The snapshot is current as of slot <slot> from <endpoint label>. This verifies account existence, owner, and token balances only. It does not decode protocol-specific CLMM/DLMM position state by itself.
```

Never say:

```text
I can rebalance automatically now.
```

or:

```text
This public RPC snapshot proves the optimal trade.
```
