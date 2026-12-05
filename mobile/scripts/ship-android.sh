#!/usr/bin/env bash
# Builds Dickmaus TV for Android and releases it to Google Play's internal testing track.
#
#   mobile/scripts/ship-android.sh                  # build, upload, release to internal testers
#   PLAY_STATUS=draft mobile/scripts/ship-android.sh  # leave the release as a draft
#
# The steps match Calder's `Expo.playInternal` (@calder-ci/std): a fresh versionCode, `expo prebuild`,
# a release bundle signed with the Play upload key, `gplay release --track internal`. It runs wherever
# the Android SDK is (ANDROID_HOME, JAVA_HOME); prefer the Linux emulator host over the Apple build Mac. The upload key and the Play service account stay
# with the host that keeps the store credentials; the private config (see ship-ios.sh) fetches the key
# just in time and runs gplay there.
set -euo pipefail

package=dev.schnau.dickmaus

cd "$(dirname "$0")/.."
# shellcheck source=/dev/null
. "${DICKMAUS_SHIP_ENV:-$HOME/.config/dickmaus/ship.env}" # store, upload_keystore, upload_password
: "${ANDROID_HOME:?needs the Android SDK}" "${JAVA_HOME:?needs a JDK}"

export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0
pnpm() { corepack pnpm "$@"; }

work=$(mktemp -d)
trap 'rm -rf "$work" android/gradle.properties' EXIT
(umask 077 && upload_keystore >"$work/upload.p12" && upload_password >"$work/password")

pnpm install --frozen-lockfile
version=$(pnpm exec expo config --json --type public | node -p 'JSON.parse(require("fs").readFileSync(0, "utf8")).version')

# Play caps versionCode at 2100000000; minutes since 1970 stay below it and grow with every upload.
ANDROID_VERSION_CODE=$(($(date -u +%s) / 60))
export ANDROID_VERSION_CODE
echo "Dickmaus TV $version ($ANDROID_VERSION_CODE) for Android"

pnpm exec expo prebuild --platform android --no-install --clean

# Gradle takes the upload key from android.injected.signing.*, in the generated gradle.properties
# (removed again on exit) rather than on a command line.
password=$(<"$work/password")
chmod 600 android/gradle.properties
printf '\n%s\n' \
  "android.injected.signing.store.file=$work/upload.p12" \
  "android.injected.signing.store.password=$password" \
  "android.injected.signing.key.alias=upload" \
  "android.injected.signing.key.password=$password" >>android/gradle.properties

# Pins every module to React Native's NDK and build tools: the SDK is read-only and holds only those.
cat >"$work/sdk.gradle" <<'GRADLE'
allprojects {
  ['com.android.library', 'com.android.application'].each { id ->
    plugins.withId(id) {
      android.ndkVersion = rootProject.ext.ndkVersion
      android.buildToolsVersion = rootProject.ext.buildToolsVersion
    }
  }
}
GRADLE

log=android/build-release.log
echo "building the bundle (log: mobile/$log)"
# On the Mac that builds Apple apps, builder-control admits Gradle beside its other builds; a Linux host
# with the SDK (the one that runs the Android emulators) builds directly and keeps that Mac free.
slot() { if command -v builder-control >/dev/null; then builder-control run --timeout 3600 -- "$@"; else "$@"; fi; }
(cd android && slot ./gradlew --no-daemon --console=plain \
  --init-script "$work/sdk.gradle" :app:bundleRelease) >"$log" 2>&1 ||
  { tail -60 "$log" >&2; exit 1; }

aab=android/app/build/outputs/bundle/release/app-release.aab
"$JAVA_HOME/bin/keytool" -printcert -jarfile "$aab" | grep -E 'Owner|SHA256:'

# gplay runs where the service account is; the bundle travels on stdin.
echo "releasing to internal testing"
# shellcheck disable=SC2016 # expanded on the store host
store 'set -e; f=$(mktemp --suffix=.aab); trap "rm -f $f" EXIT; cat >"$f"
  gplay release --package '"$package"' --track internal --bundle "$f" --status '"${PLAY_STATUS:-completed}"' --wait >/dev/null' <"$aab"
echo "Play internal testing: $version ($ANDROID_VERSION_CODE)"
