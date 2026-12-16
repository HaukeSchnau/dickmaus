# Dickmaus TV for iPhone and Android

The phone app: watch Gypsy live, talk to her push-to-talk, play the recorded voice buttons, and
optionally show your face on the MacBook. Expo (SDK 58, React Native 0.88) with native code for
WebRTC, so it builds with prebuild (`expo run:ios`, `expo run:android`), never in Expo Go.

| | |
| --- | --- |
| iOS | `dev.schnau.dickmaus`, App Store Connect app 6843350823 (team 2243J9RD68), TestFlight internal testing |
| Android | `dev.schnau.dickmaus`, Play Console app 4972737538042225923, internal testing track |
| Updates | EAS Update, Expo project @haukeschnau/dickmaus (`4bd574b2-530d-4fa5-a5aa-220ff9ce3a70`), channel `production` |

## Layout

`mobile/` is its own Bun project with its own lockfile, apart from the server's at the
repository root: the root's tsconfig, `vp check` and flake leave it out, and its dependencies never
reach the server's build. Metro, CocoaPods and Gradle see only this directory's node_modules. Use
the dev shell's Bun; Expo CLI and Metro run on its real Node. `trustedDependencies` is empty, so eas-cli's
optional DTrace probes (dtrace-provider) and protobufjs's postinstall notice stay blocked.

```
index.ts            registers react-native-webrtc's globals, then the app
src/                the screens: App.tsx, Watch.tsx, the looks in themes/ and ui/
src/Login.ts        login link -> token, SecureStore, ?auth= and Authorization header
app.config.ts       everything native: ids, permissions, plugins, icons, updates (prebuild reads it)
fingerprint.config.js  what counts as native code: the runtime version updates and store builds key on
metro.config.js     lets the app import ../src/core with one copy of every package
scripts/            render-icons.mjs
assets/             icons and splash, rendered by `bun run icons`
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
bun install
bun expo run:ios          # debug build on a simulator or a cabled iPhone, with Metro
bun expo run:android
bun run start             # Metro for a debug build that is already installed
bun run typecheck
```

A checkout that pnpm installed starts over once: Bun installs over pnpm's `node_modules/.pnpm`
without replacing its links, so run `rm -rf node_modules` in `mobile/` before the first
`bun install`.

A native change (a package with native code, a permission, a plugin option in `app.config.ts`)
needs a new build; everything else reloads from Metro. There is no expo-dev-client: expo-dev-launcher
58.1.0 calls an iOS 27.1 SDK API (`axisBehavior`) that Xcode 27.0 lacks, so Release archives failed.

## What the app sets up natively

Native modules in every build, so screens can use them without a native change:
react-native-webrtc, react-native-incall-manager (speakerphone, proximity), react-native-svg,
react-native-safe-area-context, expo-audio, expo-font, expo-haptics, expo-keep-awake,
expo-linear-gradient, expo-linking, expo-screen-orientation, expo-secure-store, expo-splash-screen,
expo-status-bar, expo-system-ui, expo-updates and expo-video. Anything else with native code changes
the runtime version, so JavaScript that uses it reaches phones only with the store builds of that
push, never as an update to the builds before.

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

## Releases

Every push to `main` releases itself through Calder (`../.calder/ci.ts`) once the checks pass
(`vp check`, `vp test run` and this app's `bun run typecheck`):

- **JavaScript and assets** go over the air to every installed build with the same runtime version:
  `ota-export` exports both platforms on the tower, and `ota-production` publishes the export to
  the EAS Update channel `production` once the server of the same commit is live. A release build
  asks for an update at every launch without waiting for it and starts it at the next launch.
- **Native changes** change the runtime version, Expo's fingerprint of the native app
  (`fingerprint.config.js`: native modules, config plugins, `app.config.ts` and the files it names,
  and the `version`). Only a runtime version that wasn't built before builds again: `testflight` on
  the Mac builder (App Store Connect, then the internal group "Hauke", which gets every build) and
  `play` on the tower (Play's internal testing track). Both check that the binary embeds the runtime
  version CI computed, and `ota-production` that its updates go to the same one.

```sh
calder trigger dickmaus --inputs '{"release":"native"}'   # new store builds although the native code was built before
calder status dickmaus-<n>                                 # follow a run; also https://calder.schnau.dev/app/
```

A TestFlight build expires after 90 days, and this app stays in TestFlight, so a schedule builds
for TestFlight on the first of every month. The store credentials (the App Store Connect key, the
Play upload key and service account, the Expo robot's token) live in the fleet's secrets and reach
only the steps that use them; none are in this repository or on a builder.

To add a tester on Android: Play Console → Dickmaus TV → Test and release → Testing → Internal
testing → Testers, tick an email list (or create one with their Google account), Save; they accept
the opt-in link shown there once and install from the Play Store. On iOS, add them in App Store
Connect → TestFlight → the internal group (team members) or an external group (needs Beta App
Review).

### Versions and build numbers

- The version is `version` in `package.json`; `app.config.ts` reads it and the fingerprint hashes
  it. Raising it is a native change: both stores get builds of the new version.
- Every store build stamps its own build number, which `app.config.ts` reads: iOS `CFBundleVersion`
  is the UTC minute (`YYYYMMDDHHMM`), Android `versionCode` the minutes since 1970.
- A development build (`expo run:ios`, `expo run:android`) loads JavaScript from Metro and never
  asks for updates.
