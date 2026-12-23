#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export NODE_ENV=production
npx --no-install expo prebuild -p android --no-install
cd android
case "${1:-apk}" in
  apk) ./gradlew :app:assembleRelease -PreactNativeArchitectures="${ABIS:-arm64-v8a}" ;;
  aab) ./gradlew :app:bundleRelease ;;
  *) exit 2 ;;
esac
