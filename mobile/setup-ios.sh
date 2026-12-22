#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "==> Checking Xcode..."
if [ ! -d "/Applications/Xcode.app" ]; then
  echo "ERROR: Xcode.app is not installed yet."
  echo "Install Xcode from the Mac App Store, open it once, then re-run this script."
  exit 1
fi

DEV_DIR="$(xcode-select -p 2>/dev/null || true)"
if [[ "$DEV_DIR" != *"/Xcode.app/"* ]]; then
  echo "==> Switching xcode-select to full Xcode (requires Mac password)..."
  sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
  sudo xcodebuild -license accept || true
fi

if ! command -v pod >/dev/null 2>&1; then
  echo "==> Installing CocoaPods via Homebrew..."
  brew install cocoapods
fi

for APP in fisso-customer fisso-partner; do
  echo ""
  echo "========================================"
  echo "==> Setting up $APP"
  echo "========================================"
  cd "$ROOT_DIR/$APP"
  npm install
  if [ ! -d "ios" ]; then
    npx cap add ios
  fi
  npx @capacitor/assets generate --ios --iconBackgroundColor '#031628' --splashBackgroundColor '#031628' || true
  npx cap sync ios
done

echo ""
echo "==> Done! Open either app in Xcode to run on your connected iPhone:"
echo "  cd \"$ROOT_DIR/fisso-customer\" && npx cap open ios"
echo "  cd \"$ROOT_DIR/fisso-partner\" && npx cap open ios"
