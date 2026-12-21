// Expo's fingerprint of the native app: the runtime version an over-the-air update must match, and
// what tells CI a commit needs new store builds. SDK 58's default preset leaves out the version and
// the build numbers every store build stamps (app.config.ts). The version goes back in, so raising
// it builds for both stores. The scripts go out, since none reaches a native build. Expo hashes the
// files the config names, but not the monochrome icon.
const { DEFAULT_SOURCE_SKIPS, SourceSkips } = require("expo/fingerprint");
const { version } = require("./package.json");

/** @type {import('expo/fingerprint').Config} */
module.exports = {
  sourceSkips: DEFAULT_SOURCE_SKIPS | SourceSkips.PackageJsonScriptsAll,
  extraSources: [
    { type: "contents", id: "version", contents: version, reasons: ["version"] },
    { type: "file", filePath: "assets/adaptive-icon-monochrome.png", reasons: ["nativeAssets"] },
  ],
};
