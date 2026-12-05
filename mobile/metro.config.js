// @ts-check
const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const projectRoot = __dirname;
/** The shared, platform-free core the web app uses too: ../src/core. */
const shared = path.resolve(projectRoot, "../src");

const config = getDefaultConfig(projectRoot);

config.watchFolders = [...(config.watchFolders ?? []), shared];

// A bare import from outside mobile/ (the shared core importing `effect`) resolves as if mobile/
// imported it. So the app bundles one copy of effect, react and react-native-webrtc, the one in
// mobile/node_modules, even when the server's install left others at the repository root.
const fromMobile = path.join(projectRoot, "index.ts");
const isBare = (/** @type {string} */ name) => !name.startsWith(".") && !path.isAbsolute(name);
const upstream = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const outside = !context.originModulePath.startsWith(projectRoot + path.sep);
  const next = outside && isBare(moduleName) ? { ...context, originModulePath: fromMobile } : context;
  return upstream ? upstream(next, moduleName, platform) : next.resolveRequest(next, moduleName, platform);
};

module.exports = config;
