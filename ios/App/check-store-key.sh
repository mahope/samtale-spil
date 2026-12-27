#!/bin/sh
# Xcode build phase: a Release build without RevenueCat's iOS key inside the web content sells nothing and unlocks
# everything (docs/iap.md), so it stops here, in CI and in a local archive. The 18+ app has no purchases.
[ "$CONFIGURATION" = Release ] || exit 0
[ "$PRODUCT_BUNDLE_IDENTIFIER" = dk.snakkespil.app ] || exit 0
if ! grep -rqE --include='*.js' 'appl_[A-Za-z0-9]{20,}' "$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/public"; then
  echo "error: NEXT_PUBLIC_REVENUECAT_IOS_KEY was missing when the web content was built: a release without it sells nothing (docs/iap.md)"
  exit 1
fi
