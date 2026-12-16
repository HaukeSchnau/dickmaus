import type { ExpoConfig } from "expo/config";

import { version } from "./package.json";

// Expo's TypeScript setup would install packages on every start; `bun run typecheck` checks the types.
process.env.EXPO_NO_TYPESCRIPT_SETUP = "1";

/** iOS bundle id and Android package. App Store Connect app 6843350823, team 2243J9RD68. */
const identity = "dev.schnau.dickmaus";

/** The server: login links, the WebSocket and the voice clips. */
const host = "dickmaus.schnau.dev";

const blush = "#F1EBF8";

/** Expo project @haukeschnau/dickmaus, whose EAS Update serves the over-the-air updates. */
const easProject = "4bd574b2-530d-4fa5-a5aa-220ff9ce3a70";

// Calder's store builds (.calder/ci.ts) stamp a fresh build number into every upload:
// IOS_BUILD_NUMBER is the UTC minute as YYYYMMDDHHMM, ANDROID_VERSION_CODE the minutes since 1970.
// The marketing version is package.json's `version`; raise it by hand.
const { IOS_BUILD_NUMBER, ANDROID_VERSION_CODE } = process.env;

const microphone = "Damit Gypsy dich hören kann, wenn du mit ihr sprichst.";
const camera = "Damit Gypsy dich auf dem Laptop sehen kann, wenn du die Kamera einschaltest.";

// The web app's fonts (src/web/fonts, all OFL), as TrueType in assets/fonts: static instances of
// the variable ones at the weights the looks use, so `fontFamily: "Jost", fontWeight: "600"` picks
// the same face on iOS and Android.
const fontFaces = [
  ...(["Jost", "Fredoka"] as const).flatMap((family) =>
    (
      [
        [400, "Regular"],
        [500, "Medium"],
        [600, "SemiBold"],
        [700, "Bold"],
      ] as const
    ).map(([weight, style]) => ({ family, weight, style })),
  ),
  { family: "Caveat", weight: 400, style: "Regular" },
  { family: "Caveat", weight: 700, style: "Bold" },
  { family: "VT323", weight: 400, style: "Regular" },
  { family: "Yesteryear", weight: 400, style: "Regular" },
].map((face) => ({ ...face, path: `./assets/fonts/${face.family}-${face.style}.ttf` }));

const fontFamilies = [...new Set(fontFaces.map((face) => face.family))];

const config: ExpoConfig = {
  name: "Dickmaus TV",
  slug: "dickmaus",
  owner: "haukeschnau",
  version,
  // Without it Expo adds web wherever react-dom resolves, as from the server's install at the repository
  // root, and the runtime version (fingerprint.config.js) would depend on what else a checkout installed.
  platforms: ["ios", "android"],
  scheme: "dickmaus",
  // Portrait in the app; the fullscreen picture locks to landscape (expo-screen-orientation).
  orientation: "default",
  userInterfaceStyle: "light",
  icon: "./assets/icon.png",
  backgroundColor: blush,
  // Expo's fingerprint of the native app (fingerprint.config.js): a build takes only the updates
  // published for its own, so JavaScript never meets native code it doesn't expect.
  runtimeVersion: { policy: "fingerprint" },
  // A release build asks for an update at launch without waiting for it, and starts the one it
  // downloaded at the next launch.
  updates: {
    url: `https://u.expo.dev/${easProject}`,
    requestHeaders: { "expo-channel-name": "production" },
  },
  extra: { eas: { projectId: easProject } },
  ios: {
    bundleIdentifier: identity,
    // Urbs UG, which owns the App Store account.
    appleTeamId: "2243J9RD68",
    buildNumber: IOS_BUILD_NUMBER || "1",
    supportsTablet: false,
    // WebRTC's DTLS-SRTP and HTTPS only: no non-exempt encryption, so no export-compliance question
    // blocks TestFlight.
    config: { usesNonExemptEncryption: false },
    associatedDomains: [`applinks:${host}`],
    infoPlist: {
      NSMicrophoneUsageDescription: microphone,
      NSCameraUsageDescription: camera,
      // Keeps listening to Gypsy with the screen locked.
      UIBackgroundModes: ["audio"],
      CFBundleDevelopmentRegion: "de",
    },
  },
  android: {
    package: identity,
    versionCode: Number(ANDROID_VERSION_CODE) || 1,
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon-foreground.png",
      backgroundImage: "./assets/adaptive-icon-background.png",
      monochromeImage: "./assets/adaptive-icon-monochrome.png",
    },
    permissions: [
      "android.permission.RECORD_AUDIO",
      "android.permission.CAMERA",
      "android.permission.MODIFY_AUDIO_SETTINGS",
      "android.permission.INTERNET",
      "android.permission.ACCESS_NETWORK_STATE",
      "android.permission.WAKE_LOCK",
    ],
    // The login links open the app once the server serves /.well-known/assetlinks.json.
    intentFilters: [
      {
        action: "VIEW",
        autoVerify: true,
        data: [{ scheme: "https", host, pathPrefix: "/hallo/" }],
        category: ["BROWSABLE", "DEFAULT"],
      },
    ],
  },
  plugins: [
    [
      "@config-plugins/react-native-webrtc",
      { cameraPermission: camera, microphonePermission: microphone },
    ],
    // No background service on Android yet: Play wants a foreground-service declaration (with a
    // video) for it. iOS keeps playing in the background through UIBackgroundModes above.
    [
      "expo-audio",
      { microphonePermission: microphone, enableBackgroundPlayback: false },
    ],
    // The login token stays out of device backups.
    ["expo-secure-store", { configureAndroidBackup: true }],
    [
      "expo-font",
      {
        ios: { fonts: fontFaces.map((face) => face.path) },
        android: {
          fonts: fontFamilies.map((fontFamily) => ({
            fontFamily,
            fontDefinitions: fontFaces
              .filter((face) => face.family === fontFamily)
              .map(({ path, weight }) => ({ path, weight })),
          })),
        },
      },
    ],
    [
      "expo-splash-screen",
      { backgroundColor: blush, image: "./assets/splash.png", imageWidth: 200 },
    ],
  ],
};

export default config;
