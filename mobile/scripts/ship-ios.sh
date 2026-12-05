#!/usr/bin/env bash
# Builds Dickmaus TV for iOS, uploads it to App Store Connect and waits until TestFlight processed it.
# Internal testers get it right away: the internal group has access to all builds.
#
#   mobile/scripts/ship-ios.sh             # build, upload, wait for processing
#   SKIP_WAIT=1 mobile/scripts/ship-ios.sh # stop after the upload
#
# Runs on the Mac that builds Apple apps (Xcode, the signing keychain). The steps match Calder's
# `Expo.testflight` (@calder-ci/std): a fresh build number, `expo prebuild`, an archive signed
# automatically through the App Store Connect API key, an export that uploads, `asc builds wait`.
#
# The credentials stay where the fleet keeps them. A private config, ~/.config/dickmaus/ship.env (or
# $DICKMAUS_SHIP_ENV), defines `store` (runs a command, such as asc, where the store credentials
# live) and `asc_key` (prints the API key); see README.md. The key lives in a private temporary
# directory for the build only.
set -euo pipefail

app_id=6843350823 # App Store Connect: "Dickmaus TV", dev.schnau.dickmaus
key_id=85N8Y9CZC4 # Urbs UG's team key
issuer_id=e4b59e5f-0f40-4b1b-996e-b7a01664676a

cd "$(dirname "$0")/.."
# shellcheck source=/dev/null
. "${DICKMAUS_SHIP_ENV:-$HOME/.config/dickmaus/ship.env}" # store, asc_key
[ "$(uname -s)" = Darwin ] || { echo "iOS builds need a Mac with Xcode" >&2; exit 1; }

# CocoaPods fails without a UTF-8 locale.
export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8
# The export copies with /usr/bin/rsync (openrsync), which starts its other end from PATH; a newer
# rsync there (Nix's) rejects openrsync's options and the export fails with "Copy failed".
export_path=/usr/bin:/bin:/usr/sbin:/sbin:$PATH
# The pnpm that package.json names, whatever pnpm the host has.
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0
pnpm() { corepack pnpm "$@"; }

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
(umask 077 && asc_key >"$work/key.p8")

pnpm install --frozen-lockfile

config=$(pnpm exec expo config --json --type public)
field() { node -e 'const c = JSON.parse(require("fs").readFileSync(0, "utf8")); console.log(process.argv[1].split(".").reduce((a, k) => a[k], c))' "$1" <<<"$config"; }
version=$(field version)
team=$(field ios.appleTeamId)

# Every upload needs a higher build number than the last: the UTC minute, as YYYYMMDDHHMM.
IOS_BUILD_NUMBER=$(date -u +%Y%m%d%H%M)
export IOS_BUILD_NUMBER
echo "Dickmaus TV $version ($IOS_BUILD_NUMBER) for iOS"

pnpm exec expo prebuild --platform ios --no-install --clean
(cd ios && pod install --silent)

workspaces=(ios/*.xcworkspace)
scheme=$(basename "${workspaces[0]}" .xcworkspace)
archive=ios/build/$scheme.xcarchive
log=ios/build/xcodebuild.log
mkdir -p ios/build
auth=(
  -allowProvisioningUpdates
  -authenticationKeyPath "$work/key.p8"
  -authenticationKeyID "$key_id"
  -authenticationKeyIssuerID "$issuer_id"
)

# builder-control admits the job beside the Mac's other builds (it may wait for a free slot); --gui
# runs it in the logged-in session, whose keychain can sign (an SSH session sees it locked).
echo "archiving (log: mobile/$log)"
builder-control run --gui --timeout 3600 -- \
  xcodebuild archive -workspace "${workspaces[0]}" -scheme "$scheme" -configuration Release \
  -destination generic/platform=iOS -archivePath "$archive" \
  DEVELOPMENT_TEAM="$team" CODE_SIGN_STYLE=Automatic "${auth[@]}" >"$log" 2>&1 ||
  { tail -60 "$log" >&2; exit 1; }

cat >"$work/export.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>teamID</key><string>$team</string>
  <key>signingStyle</key><string>automatic</string>
  <key>uploadSymbols</key><true/>
  <key>manageAppVersionAndBuildNumber</key><false/>
</dict>
</plist>
PLIST

echo "uploading"
builder-control run --gui --timeout 1800 -- \
  env PATH="$export_path" xcodebuild -exportArchive -archivePath "$archive" -exportPath ios/build/upload \
  -exportOptionsPlist "$work/export.plist" "${auth[@]}" >>"$log" 2>&1 ||
  { tail -60 "$log" >&2; exit 1; }
rm -rf "$work"

if [ -n "${SKIP_WAIT:-}" ]; then
  echo "uploaded $version ($IOS_BUILD_NUMBER); TestFlight processes it in a few minutes"
  exit 0
fi
echo "waiting for App Store Connect to process $version ($IOS_BUILD_NUMBER)"
store asc builds wait --app "$app_id" --version "$version" --build-number "$IOS_BUILD_NUMBER" \
  --platform IOS --timeout 45m --fail-on-invalid >/dev/null
echo "TestFlight: $version ($IOS_BUILD_NUMBER) is ready for internal testers"
