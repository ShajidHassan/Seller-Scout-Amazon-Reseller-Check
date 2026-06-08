#!/usr/bin/env bash
#
# build.sh — Seller Scout
# --------------------------------------------------------------------------
# Packages ONLY the runtime files into reseller-scan.zip, ready to upload to
# the Chrome Web Store. Excludes store assets, docs, scripts, screenshots and
# dev cruft.
#
# Usage:  bash scripts/build.sh
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT"

ZIP_NAME="reseller-scan.zip"

# Remove any old zip.
rm -f "$ZIP_NAME"

# Runtime files only. (Everything the manifest actually loads.)
INCLUDE=(
  "manifest.json"
  "src"
  "icons"
)

# Sanity check: required files present.
missing=0
for f in manifest.json src/content.js src/popup.html icons/icon-128.png; do
  if [ ! -e "$f" ]; then
    echo "WARN: missing $f (did you run generate-icons.py?)" >&2
    missing=1
  fi
done

zip -r -q "$ZIP_NAME" "${INCLUDE[@]}" \
  -x "*.DS_Store" \
  -x "icons/icon-master.png" \
  -x "*/.*" \
  -x "store-assets/*" \
  -x "docs/*" \
  -x "scripts/*"

SIZE="$(du -h "$ZIP_NAME" | cut -f1 | tr -d ' ')"

echo ""
echo "Seller Scout — build complete:"
echo "  Package : $ZIP_NAME ($SIZE)"
echo "  Contents:"
unzip -l "$ZIP_NAME" | awk 'NR>3 && $4 != "" {print "    " $4}' | grep -v '^    $' || true
echo ""
if [ "$missing" -ne 0 ]; then
  echo "  NOTE: some runtime files were missing — run scripts/generate-icons.py first."
fi
echo "  Upload at: https://chrome.google.com/webstore/devconsole/"
