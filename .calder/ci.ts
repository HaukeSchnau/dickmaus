import { Calder, Files, On, Step, Task, cmd } from "@calder-ci/core";
import { Bun, Expo, Project, Vp } from "@calder-ci/std";
import { Schema } from "effect";
import { flake } from "./flake.ts";

const shell = flake.devShells.ci;

/** The server's checks: `vp check` and `vp test run`, which cover the shared core in src/core too. */
const checks = Vp.tasks({ shell, setup: Bun.install({ shell }) });

/** The phone app in mobile/, with its own lockfile apart from the server's. */
const app = { dir: "mobile", shell, ownLockfile: true } as const;
const install = Bun.install({ shell, dir: "mobile", name: "install-mobile" });

/**
 * The phone app's type check, which reads the shared core as well. It gates the app's releases, not
 * the server's.
 */
const typecheck = Task.make("typecheck-mobile", {
  shell,
  setup: install,
  inputs: Files.of("mobile", "src/core"),
  run: cmd`bun run --cwd mobile typecheck`,
});

const gate = [...checks, typecheck];

/**
 * The native app's runtime version on each platform: Expo's fingerprint (mobile/fingerprint.config.js).
 * The store builds are keyed by it, so a push that changes only JavaScript reuses the last builds and
 * reaches phones as an over-the-air update alone.
 */
const ios = Expo.runtimeVersion("ios", { ...app, setup: install });
const android = Expo.runtimeVersion("android", { ...app, setup: install });

/** Exported on the tower, x86_64 Linux, where React Native's hermesc runs. */
const update = Expo.exportUpdate({
  ...app,
  setup: Bun.install({
    shell,
    dir: "mobile",
    platform: "x86_64-linux",
    name: "install-mobile-tower",
  }),
  after: gate,
}).pipe(Step.timeout("30 minutes"));

/** Urbs UG's App Store Connect key: the project's secret, and its identifiers. */
const appStoreConnect = {
  key: "app-store-connect",
  keyId: "85N8Y9CZC4",
  issuerId: "e4b59e5f-0f40-4b1b-996e-b7a01664676a",
};

/** On the Mac agent, the only one with Xcode. The internal group gets every build without review. */
const testflight = Expo.testflight({
  packageManager: "bun",
  ...app,
  runtime: ios,
  appId: "6843350823",
  appStoreConnect,
  after: gate,
}).pipe(Step.timeout("90 minutes"));

/** On the tower, which has the Android SDK, a JDK and gplay. */
const play = Expo.playInternal({
  packageManager: "bun",
  ...app,
  runtime: android,
  keystore: "play-upload-keystore",
  password: "play-upload-password",
  serviceAccount: "play-service-account",
  after: gate,
}).pipe(Step.timeout("90 minutes"));

const standard = Project.standard({
  flake,
  checks,
  // The JavaScript goes out once the server it talks to is live, so a phone never meets an older one.
  afterDeploy: (promote) => [
    Expo.publishUpdate({
      ...app,
      setup: install,
      update,
      channel: "production",
      token: "expo-token",
      runtimes: { ios, android },
      after: [promote],
    }).pipe(Step.timeout("15 minutes")),
    testflight,
    play,
  ],
});

const release = (name: string) => ({ inputs: { release: Schema.Literal(name) } });

export default Calder.project({
  ...(standard.shared === undefined ? {} : { shared: standard.shared }),
  rules: [
    // Every push to main: the server, then the JavaScript over the air to installed builds with the
    // same runtime version, and new TestFlight and Play internal builds where it changed.
    ...standard.rules,
    On.pullRequest([typecheck]),
    // New store builds although the runtime version was built before, such as after a revert to it.
    On.manual(release("native"), [testflight, play]),
    // A TestFlight build expires after 90 days, and this app never leaves TestFlight.
    On.schedule("0 4 1 * *", { reuse: "none" }, [testflight]),
  ],
});
