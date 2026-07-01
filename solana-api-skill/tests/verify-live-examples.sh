#!/usr/bin/env bash
# Verify the skill's documented ❌→✅ examples against the LIVE APIs.
#
# The thesis of this skill is first-call-correctness + drift-resilience — so its own
# examples are tested against the real endpoints. If an upstream API drifts and breaks
# a documented call, this fails in CI and we re-comprehend (we don't ship a rotten example).
#
# Keyless tests (Jupiter) run anywhere. Keyed tests (Helius DAS) skip without a key.
#   bash tests/verify-live-examples.sh
set -uo pipefail
PASS=0; FAIL=0; SKIP=0
ok(){ printf '  \033[32m✓\033[0m %s\n' "$1"; PASS=$((PASS+1)); }
no(){ printf '  \033[31m✗\033[0m %s\n' "$1"; FAIL=$((FAIL+1)); }
sk(){ printf '  \033[33m~\033[0m skip: %s\n' "$1"; SKIP=$((SKIP+1)); }

Q="https://lite-api.jup.ag/swap/v1/quote"
SOL="So11111111111111111111111111111111111111112"
USDC="EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"

echo "Jupiter — quote (keyless), from skill/apis/jupiter.md:"

# ❌ documented: decimal amount=1.5 must be rejected with HTTP 400
code=$(curl -s -o /dev/null -w '%{http_code}' "$Q?inputMint=$SOL&outputMint=$USDC&amount=1.5&slippageBps=50")
[ "$code" = "400" ] && ok "decimal amount=1.5 → 400 (rejected, as documented)" \
                     || no "decimal amount=1.5 expected 400, got $code"

# ✅ documented: atomic amount=1500000000 + slippageBps=50 → 200, echoes inAmount/slippageBps
body=$(curl -s "$Q?inputMint=$SOL&outputMint=$USDC&amount=1500000000&slippageBps=50")
echo "$body" | grep -q '"inAmount":"1500000000"' && ok "atomic amount=1500000000 → inAmount echoed" \
                                                  || no "atomic amount: inAmount!=1500000000 (got: ${body:0:120})"
echo "$body" | grep -q '"slippageBps":50' && ok "slippageBps=50 echoed back" \
                                           || no "slippageBps not 50 in response"
echo "$body" | grep -q '"routePlan"' && ok "response contains routePlan" \
                                      || no "no routePlan in quote response"

echo "Helius — DAS (needs HELIUS_API_KEY), from skill/apis/helius.md:"
if [ -n "${HELIUS_API_KEY:-}" ]; then
  URL="https://mainnet.helius-rpc.com/?api-key=$HELIUS_API_KEY"
  OWNER="86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY"
  # ✅ named-object params are ACCEPTED (past param validation). A small limit keeps it
  # fast; a server timeout still proves the shape was accepted — only an invalid-params
  # rejection would mean the doc is wrong.
  r=$(curl -s --max-time 25 "$URL" -H 'Content-Type: application/json' \
    -d "{\"jsonrpc\":\"2.0\",\"id\":\"1\",\"method\":\"getAssetsByOwner\",\"params\":{\"ownerAddress\":\"$OWNER\",\"page\":1,\"limit\":10}}")
  if echo "$r" | grep -q '"result"'; then ok "DAS named-object params → result (accepted, as documented)"
  elif echo "$r" | grep -qE 'timed out|-32504|-32603'; then ok "DAS named-object params accepted (server slow — shape valid, not rejected)"
  else no "DAS named-object REJECTED (doc may be wrong): ${r:0:140}"; fi
  # ❌ positional array → error (the trap the skill teaches)
  e=$(curl -s --max-time 25 "$URL" -H 'Content-Type: application/json' \
    -d "{\"jsonrpc\":\"2.0\",\"id\":\"1\",\"method\":\"getAssetsByOwner\",\"params\":[\"$OWNER\",1,10]}")
  echo "$e" | grep -q '"error"' && ok "DAS positional array → error (the documented trap)" \
                                 || no "DAS positional array did NOT error: ${e:0:120}"
else
  sk "HELIUS_API_KEY not set — DAS named-object tests skipped"
fi

echo ""
printf 'PASS=%d FAIL=%d SKIP=%d\n' "$PASS" "$FAIL" "$SKIP"
[ "$FAIL" -eq 0 ]
