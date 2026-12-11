#!/usr/bin/env bash
# Builds the Windows installer with NSIS directly (works on Linux without Wine).
# Run `npx electron-builder --win portable --x64` (or --dir) first so dist/win-unpacked exists.
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION=$(node -p "require('./package.json').version")
[ -d dist/win-unpacked ] || npx electron-builder --win dir --x64
makensis -V2 -DVERSION="$VERSION" -DSRC="$PWD/dist/win-unpacked" -DOUT="$PWD/dist/Logos-Setup-$VERSION.exe" build/installer.nsi
echo "Built dist/Logos-Setup-$VERSION.exe"
