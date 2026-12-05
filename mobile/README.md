# Dickmaus TV for iPhone and Android

The phone app: watch Gypsy live, talk to her push-to-talk, play the recorded voice buttons, and
optionally show your face on the MacBook. Expo (SDK 58, React Native 0.88) with native code for
WebRTC, so it builds with prebuild (`expo run:ios`, `expo run:android`), never in Expo Go.

Right now it is a placeholder: log in with the personal link, see whether the server lets you in.
The real UI moves in from the web app and uses the shared core in `../src/core`.

| | |
| --- | --- |
| iOS | `dev.schnau.dickmaus`, App Store Connect app 6843350823 (team 2243J9RD68), TestFlight internal testing |
| Android | `dev.schnau.dickmaus`, Play Console app 4972737538042225923, internal testing track |

## Layout

`mobile/` is its own pnpm workspace with its own lockfile, apart from the server's at the
repository root: the root's tsconfig, `vp check` and flake leave it out, and its dependencies never
reach the server's build. Use the pnpm that `package.json` names (`corepack pnpm`, or the dev shell's).

```
index.ts            registers react-native-webrtc's globals, then the app
src/App.tsx         the placeholder screens
src/Login.ts        login link -> token, SecureStore, ?auth= and Authorization header
app.config.ts       everything native: ids, permissions, plugins, icons (prebuild reads it)
metro.config.js     lets the app import ../src/core with one copy of every package
scripts/            ship-ios.sh, ship-android.sh, render-icons.mjs
assets/             icons and splash, rendered by `pnpm icons`
```

`ios/` and `android/` are generated (`expo prebuild`) and ignored; change `app.config.ts` or a
config plugin instead.

## The shared core

The core in `../src/core/*.ts` is platform-free TypeScript on Effect. It uses only globals
(`WebSocket`, `RTCPeerConnection`, `MediaStream`, `navigator.mediaDevices`), and `index.ts` calls
`registerGlobals()` from react-native-webrtc before anything else runs. Import it with its extension:

```ts
import { parseServerMessage } from "../../src/core/Protocol.ts";
```

Its imports of `effect` (and later `react` or `react-native-webrtc`) must resolve to this app's
`node_modules`, not to the server's install at the repository root, or the bundle would carry two
copies:

- Metro (`metro.config.js`) watches `../src` and resolves every bare import from a file outside
  `mobile/` as if `mobile/index.ts` made it.
- TypeScript (`tsconfig.json`) includes `../src/core` and maps `effect` to this app's copy with
  `paths`. Add a mapping when the core imports another package.

Checked on 5 Dec 2026 with a decoy `effect` in the root `node_modules`: `pnpm typecheck` resolved
all of the core's `effect` imports to `mobile/node_modules`, and the bundle (`expo export`) held the
core's modules with exactly one copy each of effect 4.2.0, react 19.3.0 and react-native-webrtc
155.0.2, none of the decoy.

## Develop

```sh
cd mobile
corepack pnpm install
corepack pnpm exec expo run:ios          # debug build on a simulator or a cabled iPhone, with Metro
corepack pnpm exec expo run:android
corepack pnpm start                      # Metro for a debug build that is already installed
corepack pnpm typecheck
```

A native change (a package with native code, a permission, a plugin option in `app.config.ts`)
needs a new build; everything else reloads from Metro. There is no expo-dev-client: expo-dev-launcher
58.1.0 calls an iOS 27.1 SDK API (`axisBehavior`) that Xcode 27.0 lacks, so Release archives failed.

## What the app sets up natively

Native modules in every build, so screens can use them without a native change:
react-native-webrtc, react-native-incall-manager (speakerphone, proximity), react-native-svg,
react-native-safe-area-context, expo-audio, expo-font, expo-haptics, expo-keep-awake,
expo-linear-gradient, expo-linking, expo-secure-store, expo-splash-screen, expo-status-bar and
expo-system-ui. Anything else with native code needs a new store build before JavaScript may use it.

- **Fonts.** The web app's five fonts are built in (expo-font's config plugin), so no `useFonts` is
  needed: `fontFamily` `"Jost"` and `"Fredoka"` (weights 400, 500, 600, 700), `"Caveat"` (400, 700),
  `"VT323"` and `"Yesteryear"`, with `fontWeight` choosing the face, the same on iOS and Android.
  `assets/fonts/` holds static TrueType instances of `src/web/fonts`' variable WOFF2 files (fontTools'
  instancer), and the OFL texts. Add a weight in `app.config.ts` (`fontFaces`) and as a file, and
  build again.
- **Permissions.** Microphone (talking, recording voice buttons) and camera (your face on the
  MacBook), with German texts in `app.config.ts`. No location, no photos.
- **Audio.** `UIBackgroundModes: audio` on iOS, so the live sound keeps playing with the screen
  locked, and `setAudioModeAsync({ playsInSilentMode: true })`, so it plays with the silent switch
  on. Android has no background playback service yet; Play wants a foreground-service declaration
  with a video for one.
- **Login.** The server's links are `https://dickmaus.schnau.dev/hallo/<name>/<sig>`; the app keeps
  `<name>.<sig>` in SecureStore (this device only, left out of backups) and sends it as
  `?auth=<token>` on `wss://dickmaus.schnau.dev/ws` and as `Authorization: Dickmaus <token>` on HTTP.
  It takes the link pasted on the first screen, or opened as `dickmaus://hallo/<name>/<sig>`.
- **App links.** The app claims `https://dickmaus.schnau.dev/hallo/*` (iOS associated domain,
  Android `autoVerify` intent filter). Until the server serves the two files below, those links
  open in the browser as before.
- **Export compliance.** `ITSAppUsesNonExemptEncryption = false` (only HTTPS and WebRTC's
  DTLS-SRTP), so TestFlight asks nothing.

### What the server must serve for app links

Both as `application/json`, over HTTPS, without a redirect:

`/.well-known/apple-app-site-association`

```json
{ "applinks": { "details": [{ "appIDs": ["2243J9RD68.dev.schnau.dickmaus"], "components": [{ "/": "/hallo/*" }] }] } }
```

`/.well-known/assetlinks.json`, with the SHA-256 of the app signing certificate (Play App Signing,
Play Console → Test and release → App integrity) and of the upload certificate:

```json
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "dev.schnau.dickmaus",
    "sha256_cert_fingerprints": [
      "19:81:09:8B:DB:E9:4F:17:C8:13:93:06:34:17:0C:D2:9D:B3:FE:DC:A1:FB:15:A3:47:E3:F4:35:CC:80:D3:0C",
      "23:04:A6:7B:46:DB:BA:34:BC:F7:B3:C9:3A:A3:F1:98:D4:5B:31:AA:5E:21:41:3E:66:B0:F5:44:17:EA:13:B7"
    ]
  }
}]
```

## Ship a build

One command each, on the Mac that builds Apple apps (Xcode, the signing keychain, the Android SDK):

```sh
mobile/scripts/ship-ios.sh       # build, upload to App Store Connect, wait until TestFlight processed it
mobile/scripts/ship-android.sh   # build, upload, release to Play's internal testing track
```

Internal testers get each build without review: the TestFlight internal group has access to all
builds, and the Play internal track has a tester list. To add someone on Android: Play Console →
Dickmaus TV → Test and release → Testing → Internal testing → Testers, tick an email list (or create
one with their Google account), Save; they then accept the opt-in link shown there once and install
from the Play Store. On iOS, add them in App Store Connect → TestFlight → the internal group (team
members) or an external group (needs Beta App Review).

Neither store's credentials are in this repository or on the build Mac. The scripts read a private
config, `~/.config/dickmaus/ship.env` (or `$DICKMAUS_SHIP_ENV`), that defines four shell functions:

| Function | Does |
| --- | --- |
| `store <command>` | runs a command where the store credentials live, with stdin passed through: `asc` (App Store Connect) and `gplay` (Play) are installed there with their keys |
| `asc_key` | prints the App Store Connect API key (`.p8`) that signs and uploads |
| `upload_keystore`, `upload_password` | print the Play upload key (PKCS12, alias `upload`) and its password |

The scripts put the keys into a private temporary directory for the build and remove them on exit.

Each script takes about 20 minutes on the build Mac when it is idle; `builder-control` may hold a
build back while the Mac's other jobs run. The first Play release (0.1.0, 5 Dec 2026) had to go up
as a draft (`PLAY_STATUS=draft`) and be rolled out once in the Console, as Play requires for a new
app; every later release goes out to internal testers straight from the script.

### Versions and build numbers

- The version is `version` in `package.json` (0.1.0); `app.config.ts` reads it. Raise it by hand
  for a release that should look new; TestFlight groups builds by it.
- Every upload gets a fresh build number, as Calder's Expo release steps do: iOS
  `CFBundleVersion` is the UTC minute (`YYYYMMDDHHMM`), Android `versionCode` the minutes since
  1970. Two uploads in the same minute would collide; nothing else needs bumping.
- There are no over-the-air updates yet (no `expo-updates`), so every change reaches phones through a
  new store build: about 15 minutes for iOS until TestFlight has processed it, a few minutes for Play.
