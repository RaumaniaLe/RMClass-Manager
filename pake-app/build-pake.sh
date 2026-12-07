#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

URL="${1:-${RAILWAY_URL:-https://rmclass-manager-production.up.railway.app}}"
NAME="${2:-RMClassManager}"

if [ -z "$URL" ]; then
  read -r -p "Nhap URL web Railway (VD: https://rmclass-manager-production.up.railway.app): " URL
fi
URL="${URL%/}"

if ! command -v pake >/dev/null 2>&1; then
  echo "Chua thay 'pake'. Hay cai Node.js, Rust, webkit2gtk (Linux) / Xcode CLT (macOS), sau do chay:"
  echo "  npm install -g pake-cli"
  exit 1
fi

mkdir -p ./dist
pake "$URL" --name "$NAME" --icon ./icon.png --width 1280 --height 820 --inject ./pake-inject.js
for f in ./*.dmg ./*.deb ./*.AppImage ./*.exe ./*.msi; do
  [ -e "$f" ] && mv -f "$f" ./dist/
done
echo "Xong! File cai dat nam trong: $(pwd)/dist"
