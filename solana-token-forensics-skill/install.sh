#!/bin/bash
set -e

echo "🔍 Installing Solana Token Forensics..."

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js not found. Please install Node.js 18+"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js 18+ required. Found: $(node -v)"
    exit 1
fi

echo "✅ Node.js $(node -v)"

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Build
echo "🔨 Building..."
npm run build

# Make CLI executable
chmod +x dist/forensics.js

echo ""
echo "✅ Installation complete!"
echo ""
echo "Usage:"
echo "  analyze-token <TOKEN_ADDRESS>"
echo ""
echo "Optional:"
echo "  export HELIUS_API_KEY=your-key"
echo "  export SOLANA_RPC_URL=https://your-rpc.com"
