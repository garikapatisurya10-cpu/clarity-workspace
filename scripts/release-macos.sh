#!/usr/bin/env bash
set -euo pipefail

export PATH="$HOME/.cargo/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"

# Determine next version automatically from latest GitHub Release (e.g. v0.2.8 -> 0.2.9)
if [ -n "${1:-}" ]; then
  VERSION="${1#v}"
else
  LATEST_TAG=$(gh release view --json tagName -q '.tagName' 2>/dev/null || echo "v0.2.8")
  CLEAN="${LATEST_TAG#v}"
  MAJOR=$(echo "$CLEAN" | cut -d. -f1)
  MINOR=$(echo "$CLEAN" | cut -d. -f2)
  PATCH=$(echo "$CLEAN" | cut -d. -f3)
  VERSION="${MAJOR}.${MINOR}.$((PATCH + 1))"
fi

echo "==> Building Clarity v${VERSION} for macOS (Apple Silicon)..."

node -e "
  const fs = require('fs');
  const p = 'src-tauri/tauri.conf.json';
  const cfg = JSON.parse(fs.readFileSync(p, 'utf8'));
  cfg.version = '${VERSION}';
  fs.writeFileSync(p, JSON.stringify(cfg, null, 2) + '\n');
"

npx tauri build

APP_DIR="src-tauri/target/release/bundle/macos"
DMG_FILE=$(ls src-tauri/target/release/bundle/dmg/*.dmg | head -n 1)
TAR_FILE="Clarity-macos-aarch64.tar.gz"

echo "==> Packaging ${TAR_FILE}..."
tar -czf "${TAR_FILE}" -C "${APP_DIR}" Clarity.app

echo "==> Publishing GitHub Release v${VERSION}..."
gh release create "v${VERSION}" "${TAR_FILE}" "${DMG_FILE}" \
  --title "Clarity v${VERSION}" \
  --notes "macOS Apple Silicon release for Clarity v${VERSION}.
- **In-app update:** Open Clarity → Settings → Check for Updates → Update & Relaunch.
- **Fresh install:** Download \`$(basename "${DMG_FILE}")\` below."

rm -f "${TAR_FILE}"

echo "==> Done! Clarity v${VERSION} is live on GitHub Releases."
