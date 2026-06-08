#!/usr/bin/env bash
# Deploy the ligo contract to Stellar testnet, then write the contract
# ID into web/.env.local so the frontend can call it.
set -euo pipefail

IDENTITY="${1:-workshop}"
NETWORK="testnet"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WASM="target/wasm32v1-none/release/ligo.wasm"
ENV_FILE="$ROOT/web/.env.local"

cd "$ROOT"

# 1. Ensure a funded testnet identity exists
if ! stellar keys ls | grep -qx "$IDENTITY"; then
  echo "Creating + funding testnet identity '$IDENTITY'..."
  stellar keys generate "$IDENTITY" --network "$NETWORK" --fund
fi

ADMIN_ADDRESS=$(stellar keys address "$IDENTITY")
echo "Admin address: $ADMIN_ADDRESS"

# 2. Build the contract to wasm
echo "Building contract..."
stellar contract build

# 3. Get native asset contract ID
echo "Getting native XLM asset contract ID..."
TOKEN_ID=$(stellar contract id asset --asset native --network "$NETWORK")
echo "Native asset contract ID: $TOKEN_ID"

# 4. Deploy to testnet (returns the contract ID, starting with C...)
echo "Deploying to $NETWORK..."
CONTRACT_ID=$(stellar contract deploy \
  --wasm "$WASM" \
  --source-account "$IDENTITY" \
  --network "$NETWORK")
echo "Deployed contract ID: $CONTRACT_ID"

# 5. Initialise Ligo contract
echo "Initialising Ligo contract..."
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source-account "$IDENTITY" \
  --network "$NETWORK" \
  -- init --admin "$ADMIN_ADDRESS" --token_id "$TOKEN_ID" || echo "(init skipped — contract may already be initialised)"

# 6. Write NEXT_PUBLIC_CONTRACT_ID into web/.env.local
if [ -f "$ENV_FILE" ]; then
  grep -v '^NEXT_PUBLIC_CONTRACT_ID=' "$ENV_FILE" > "$ENV_FILE.tmp" || true
  mv "$ENV_FILE.tmp" "$ENV_FILE"
fi
echo "NEXT_PUBLIC_CONTRACT_ID=$CONTRACT_ID" >> "$ENV_FILE"
echo ""
echo "Wrote NEXT_PUBLIC_CONTRACT_ID=$CONTRACT_ID to web/.env.local"
echo "Restart 'npm run dev' to pick up the new contract ID."
