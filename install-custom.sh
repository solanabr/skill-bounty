#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -ne 1 ]; then
  echo "Usage: ./install-custom.sh <target-directory>" >&2
  exit 1
fi

TARGET_DIR="$1"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

mkdir -p "${TARGET_DIR}"
cp -R "${SCRIPT_DIR}/skill" "${TARGET_DIR}/"
cp -R "${SCRIPT_DIR}/agents" "${TARGET_DIR}/"
cp -R "${SCRIPT_DIR}/commands" "${TARGET_DIR}/"
cp -R "${SCRIPT_DIR}/rules" "${TARGET_DIR}/"
cp -R "${SCRIPT_DIR}/examples" "${TARGET_DIR}/"
cp "${SCRIPT_DIR}/README.md" "${TARGET_DIR}/README.md"
cp "${SCRIPT_DIR}/LICENSE" "${TARGET_DIR}/LICENSE"

echo "Installed Solana Transaction Debugger skill to ${TARGET_DIR}"
