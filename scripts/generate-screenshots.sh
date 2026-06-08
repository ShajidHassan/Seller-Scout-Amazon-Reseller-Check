#!/usr/bin/env bash
#
# generate-screenshots.sh — Seller Scout
# --------------------------------------------------------------------------
# Renders each marketing scene HTML in store-assets/screenshots/ to a 1280x800
# PNG using headless Chrome/Chromium. Output PNGs land next to their HTML.
#
# Usage:  bash scripts/generate-screenshots.sh
# Needs:  Google Chrome or Chromium installed.
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
SCENES_DIR="$ROOT/store-assets/screenshots"

# --- locate Chrome / Chromium --------------------------------------------
find_chrome() {
  # Explicit override always wins.
  if [ -n "${CHROME_OVERRIDE:-}" ] && [ -x "$CHROME_OVERRIDE" ]; then
    echo "$CHROME_OVERRIDE"; return 0
  fi
  local candidates=(
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    "/Applications/Google Chrome 2.app/Contents/MacOS/Google Chrome"
    "/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary"
    "/Applications/Chromium.app/Contents/MacOS/Chromium"
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"
  )
  for c in "${candidates[@]}"; do
    [ -x "$c" ] && { echo "$c"; return 0; }
  done
  # Puppeteer / Playwright managed Chrome caches.
  local cached
  cached="$(ls -t "$HOME/.cache/puppeteer/chrome/"*/chrome-*/"Google Chrome for Testing" 2>/dev/null | head -1 || true)"
  [ -n "$cached" ] && [ -x "$cached" ] && { echo "$cached"; return 0; }
  for bin in google-chrome google-chrome-stable chromium chromium-browser microsoft-edge; do
    if command -v "$bin" >/dev/null 2>&1; then
      command -v "$bin"; return 0
    fi
  done
  return 1
}

CHROME="$(find_chrome || true)"
if [ -z "${CHROME:-}" ]; then
  echo "ERROR: Could not find Google Chrome or Chromium." >&2
  echo "Install Chrome, or set CHROME=/path/to/chrome and re-run." >&2
  exit 1
fi
echo "Using browser: $CHROME"

shopt -s nullglob
scenes=("$SCENES_DIR"/*.html)
if [ ${#scenes[@]} -eq 0 ]; then
  echo "ERROR: No .html scenes found in $SCENES_DIR" >&2
  exit 1
fi

# A bounded-wait helper: kill the render if Chrome refuses to exit.
run_with_timeout() {
  local secs="$1"; shift
  if command -v timeout >/dev/null 2>&1; then
    timeout "$secs" "$@"; return $?
  elif command -v gtimeout >/dev/null 2>&1; then
    gtimeout "$secs" "$@"; return $?
  fi
  # Pure-bash fallback timeout.
  "$@" &
  local pid=$!
  ( sleep "$secs"; kill -9 "$pid" 2>/dev/null ) &
  local watcher=$!
  wait "$pid" 2>/dev/null; local rc=$?
  kill "$watcher" 2>/dev/null
  return $rc
}

generated=()
TMP_ROOT="$(mktemp -d)"
trap 'rm -rf "$TMP_ROOT"' EXIT

for scene in "${scenes[@]}"; do
  base="$(basename "$scene" .html)"
  out="$SCENES_DIR/$base.png"
  profile="$TMP_ROOT/$base"  # fresh profile per render avoids lock contention
  echo "Rendering $base.html -> $base.png"
  run_with_timeout 30 "$CHROME" \
    --headless=new --disable-gpu --hide-scrollbars \
    --no-sandbox --no-first-run --no-default-browser-check \
    --user-data-dir="$profile" \
    --window-size=1280,800 \
    --virtual-time-budget=3000 \
    --screenshot="$out" \
    "file://$scene" >/dev/null 2>&1 || true
  if [ -s "$out" ]; then
    generated+=("$out")
  else
    echo "  WARN: render produced no output for $base" >&2
  fi
done

echo ""
echo "Seller Scout — screenshots generated (${#generated[@]}):"
for g in "${generated[@]}"; do
  echo "  ${g#$ROOT/}"
done
